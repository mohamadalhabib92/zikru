import * as Linking from 'expo-linking';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import { Text } from '@/ui/Text';
import { GpsHint } from '@/components/GpsHint';
import type { GpsFailure } from '@/lib/gps-hint';
import { readGpsPlace } from '@/lib/location';
import { L } from '@/lib/l10n';
import { isIosAppOnMac } from '@/lib/mac';
import {
  DEFAULT_MOSQUE_RADIUS_M,
  MOSQUE_CACHE_KEY,
  MOSQUE_RADII_M,
  directionsPlatform,
  directionsUrl,
  fetchNearbyMosques,
  formatDistanceM,
  isMosqueRadius,
  roundCoord,
  type Mosque,
  type MosqueCache,
  type MosqueRadiusM,
} from '@/lib/mosques';
import { examplePlaceMark } from '@/lib/release-content';
import { useSettings } from '@/lib/settings';
import { loadJSON, saveCacheJSON } from '@/lib/storage';
import { HeroHeader, IconBadge, tapHaptic } from '@/ui/ds';
import { Button, Card, Chip, Muted, Notice, Row, Screen, Spacer } from '@/ui/kit';
import { brand as b } from '@/ui/theme';

type Origin = { lat: number; lng: number; label: string; source: 'gps' | 'place' };

export default function Mosques() {
  const { s, t: tr } = useSettings();
  const fallbackName = L('Mosquée');
  const [radius, setRadius] = useState<MosqueRadiusM>(DEFAULT_MOSQUE_RADIUS_M);
  const [gpsOrigin, setGpsOrigin] = useState<Origin | null>(null);
  const [busyGps, setBusyGps] = useState(false);
  const [gpsErr, setGpsErr] = useState<GpsFailure | null>(null);
  const [loading, setLoading] = useState(true);
  const [mosques, setMosques] = useState<Mosque[]>([]);
  const [stale, setStale] = useState(false);
  const [failed, setFailed] = useState(false);
  const [empty, setEmpty] = useState(false);

  const origin: Origin = gpsOrigin ?? {
    lat: s.place.lat,
    lng: s.place.lng,
    label: s.place.label,
    source: 'place',
  };

  const search = useCallback(
    async (force = false) => {
      const cache = await loadJSON<MosqueCache | null>(MOSQUE_CACHE_KEY, null);
      setFailed(false);
      const result = await fetchNearbyMosques({
        lat: origin.lat,
        lng: origin.lng,
        radiusM: radius,
        lang: s.lang,
        fallbackName,
        cache,
        force,
      });
      if (result.ok) {
        setMosques(result.mosques);
        setStale(result.stale);
        setEmpty(result.mosques.length === 0);
        setFailed(false);
        if (result.source === 'network') {
          await saveCacheJSON(MOSQUE_CACHE_KEY, {
            at: Date.now(),
            lat: roundCoord(origin.lat),
            lng: roundCoord(origin.lng),
            radiusM: radius,
            mosques: result.mosques,
          } satisfies MosqueCache);
        }
      } else {
        setMosques([]);
        setStale(false);
        setEmpty(false);
        setFailed(true);
      }
      setLoading(false);
    },
    [fallbackName, origin.lat, origin.lng, radius, s.lang],
  );

  useEffect(() => {
    let live = true;
    void loadJSON<MosqueCache | null>(MOSQUE_CACHE_KEY, null).then((cache) => {
      if (!live) return;
      void fetchNearbyMosques({
        lat: origin.lat,
        lng: origin.lng,
        radiusM: radius,
        lang: s.lang,
        fallbackName,
        cache,
        force: false,
      }).then((result) => {
        if (!live) return;
        if (result.ok) {
          setMosques(result.mosques);
          setStale(result.stale);
          setEmpty(result.mosques.length === 0);
          setFailed(false);
          if (result.source === 'network') {
            void saveCacheJSON(MOSQUE_CACHE_KEY, {
              at: Date.now(),
              lat: roundCoord(origin.lat),
              lng: roundCoord(origin.lng),
              radiusM: radius,
              mosques: result.mosques,
            } satisfies MosqueCache);
          }
        } else {
          setMosques([]);
          setStale(false);
          setEmpty(false);
          setFailed(true);
        }
        setLoading(false);
      });
    });
    return () => {
      live = false;
    };
  }, [fallbackName, origin.lat, origin.lng, radius, s.lang]);

  const radiusLabel = useMemo(
    () =>
      ({
        2000: '2 km',
        5000: '5 km',
        10000: '10 km',
        25000: '25 km',
      }) as Record<MosqueRadiusM, string>,
    [],
  );

  const openDirections = (m: Mosque) => {
    tapHaptic('select');
    const platform = directionsPlatform(Platform.OS, isIosAppOnMac());
    void Linking.openURL(directionsUrl(m.lat, m.lng, m.name, platform)).catch(() => {});
  };

  return (
    <Screen>
      <HeroHeader>
        <Text style={{ color: b.heroMuted, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase' }}>{L('Localisateur de mosquées')}</Text>
        <Text style={{ color: b.heroText, fontSize: 22, fontWeight: '800', marginTop: 6 }}>{L('Mosquées à proximité')}</Text>
        <Text style={{ color: b.heroMuted, marginTop: 8, fontSize: 14 }}>
          {L('Autour de {place}', { place: origin.label })}
          {origin.source === 'place' ? examplePlaceMark(s.place.source) : ''}
        </Text>
      </HeroHeader>
      <Spacer h={16} />
      <Notice
        tone="info"
        title={L('Position et confidentialité')}
        text={L('Les horaires restent calculés sur l’appareil. Pour lister les mosquées, des coordonnées arrondies (~100 m) sont envoyées à OpenStreetMap (Overpass). Zikru n’a pas de serveur de localisation et n’enregistre pas votre position.')}
        icon="shield-checkmark-outline"
      />
      <Spacer />
      <Card>
        <Muted>{L('Rayon de recherche')}</Muted>
        <Spacer h={8} />
        <Row wrap gap={8}>
          {MOSQUE_RADII_M.map((r) => (
            <Chip
              key={r}
              label={radiusLabel[r]}
              active={radius === r}
              onPress={() => {
                tapHaptic('select');
                if (!isMosqueRadius(r) || r === radius) return;
                setLoading(true);
                setRadius(r);
              }}
            />
          ))}
        </Row>
        <Spacer />
        {Platform.isTV ? (
          <Muted>{L('Sur le téléviseur, la recherche utilise la ville déjà choisie pour les horaires, sans GPS.')}</Muted>
        ) : (
          <>
            <Muted>{L('Avant d’utiliser le GPS, Zikru lit la position au premier plan seulement. Vous pouvez garder la ville des horaires.')}</Muted>
            <Spacer h={8} />
            <Button
              title={tr.use_gps}
              icon="locate-outline"
              variant="secondary"
              loading={busyGps}
              onPress={async () => {
                setBusyGps(true);
                setGpsErr(null);
                const p = await readGpsPlace();
                setBusyGps(false);
                if (p.ok) {
                  setLoading(true);
                  setGpsOrigin({ lat: p.place.lat, lng: p.place.lng, label: p.place.label, source: 'gps' });
                } else setGpsErr(p.reason);
              }}
            />
            <GpsHint reason={gpsErr} />
            {gpsOrigin ? (
              <>
                <Spacer h={8} />
                <Button
                  title={L('Revenir à la ville des horaires')}
                  variant="ghost"
                  onPress={() => {
                    setLoading(true);
                    setGpsOrigin(null);
                    setGpsErr(null);
                  }}
                />
              </>
            ) : null}
          </>
        )}
      </Card>
      <Spacer />
      {loading ? <Notice tone="info" title={L('Recherche des mosquées…')} icon="hourglass-outline" /> : null}
      {stale && !loading ? (
        <Notice tone="warning" title={L('Derniers résultats enregistrés')} text={L('Réseau faible ou hors ligne. Voici la dernière liste reçue, sans mosquée inventée.')} icon="cloud-offline-outline" />
      ) : null}
      {failed && !loading ? (
        <Card>
          <Notice tone="warning" title={L('Mosquées indisponibles')} text={L('Hors ligne ou réseau faible. Aucune mosquée n’est inventée. Réessayez lorsque la connexion revient.')} icon="cloud-offline-outline" />
          <Spacer />
          <Button title={L('Réessayer')} icon="refresh-outline" onPress={() => { setLoading(true); void search(true); }} />
        </Card>
      ) : null}
      {empty && !loading && !failed ? (
        <Card>
          <Notice tone="info" title={L('Aucune mosquée trouvée dans ce rayon.')} text={L('Élargissez le rayon, ou vérifiez le nom du lieu dans OpenStreetMap.')} icon="search-outline" />
          <Spacer />
          <Button title={L('Réessayer')} variant="secondary" icon="refresh-outline" onPress={() => { setLoading(true); void search(true); }} />
        </Card>
      ) : null}
      {!loading && mosques.length > 0
        ? mosques.map((m) => (
            <Card key={m.id}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                <IconBadge icon="business-outline" color={b.teal} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: b.ink, fontSize: 17, fontWeight: '800' }}>{m.name}</Text>
                  <Text style={{ color: b.goldDeep, fontWeight: '800', marginTop: 4, fontVariant: ['tabular-nums'] }}>{formatDistanceM(m.distanceM)}</Text>
                  {m.address ? <Muted>{m.address}</Muted> : <Muted>{L('Adresse non indiquée dans OpenStreetMap')}</Muted>}
                </View>
              </View>
              <Spacer />
              <Button title={L('Itinéraire')} icon="navigate-outline" onPress={() => openDirections(m)} accessibilityLabel={`${L('Itinéraire')} · ${m.name}`} />
            </Card>
          ))
        : null}
      <Spacer />
      <Text style={{ color: b.inkMuted, fontSize: 12, lineHeight: 18 }}>{L('Données © les contributeurs OpenStreetMap, licence ODbL. Les fiches peuvent être incomplètes.')}</Text>
    </Screen>
  );
}
