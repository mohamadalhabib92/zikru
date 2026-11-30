import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { accessibilityLabel, containerBackground, font, foregroundStyle, lineLimit, minimumScaleFactor, monospacedDigit, padding, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { RamadanWidgetProps } from '../../src/lib/ramadan-widget';

/**
 * Widget Ramadan (iPhone) : jour, suhur, iftar, compte à rebours de la prochaine prière.
 * Les textes viennent de l’instantané du groupe d’apps (déjà localisés). Aucune donnée réseau.
 */
const RamadanWidget = (p: RamadanWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const dark = env.colorScheme === 'dark';
  const bg = dark ? '#0F3D30' : '#F6F3EA';
  const fg = dark ? '#F6F3EA' : '#0F3D30';
  const accent = dark ? '#3DBE8B' : '#0E6B4F';
  const gold = '#D9B65C';
  const title = p?.title || 'Ramadan';
  const active = !!p?.active;
  const hasNext = !!p && p.nextAt > p.nextFrom;
  const nextRange = hasNext ? { lower: new Date(p.nextFrom), upper: new Date(p.nextAt) } : null;
  const day = p?.dayLabel || p?.status || '';
  const label = p?.inline || title;
  const fam = env.widgetFamily;
  if (fam === 'accessoryInline') {
    return <Text modifiers={[widgetURL(p?.url || 'zikru:///ramadan'), accessibilityLabel(label)]}>{label}</Text>;
  }
  if (fam === 'accessoryCircular') {
    const top = active && p.day > 0 ? String(p.day) : title;
    const sub = active && p.milestoneTime ? p.milestoneTime : p?.nextTime || '–';
    return (
      <VStack spacing={0} modifiers={[widgetURL(p?.url || 'zikru:///ramadan'), accessibilityLabel(label)]}>
        <Text modifiers={[font({ size: 14, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.6)]}>{top}</Text>
        <Text modifiers={[font({ size: 11, weight: 'semibold' }), monospacedDigit(), lineLimit(1)]}>{sub}</Text>
      </VStack>
    );
  }
  if (fam === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[widgetURL(p?.url || 'zikru:///ramadan'), accessibilityLabel(label)]}>
        <Text modifiers={[font({ size: 13, weight: 'semibold' }), lineLimit(1)]}>{day || title}</Text>
        <Text modifiers={[font({ size: 12 }), lineLimit(1), monospacedDigit()]}>
          {active ? `${p.suhurLabel} ${p.suhurTime} · ${p.iftarLabel} ${p.iftarTime}` : p?.status || ''}
        </Text>
        {hasNext && nextRange ? <Text timerInterval={nextRange} countsDown modifiers={[font({ size: 14, weight: 'bold' }), monospacedDigit()]} /> : null}
      </VStack>
    );
  }
  const big = fam === 'systemMedium';
  return (
    <VStack alignment="leading" spacing={big ? 6 : 3} modifiers={[padding({ all: big ? 4 : 2 }), containerBackground(bg, 'widget'), widgetURL(p?.url || 'zikru:///ramadan'), accessibilityLabel(label)]}>
      <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(accent), lineLimit(1)]}>{title}</Text>
      <Text modifiers={[font({ size: big ? 22 : 16, weight: 'bold' }), foregroundStyle(fg), lineLimit(1), minimumScaleFactor(0.7)]}>{day || '–'}</Text>
      {active ? <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(gold), lineLimit(1)]}>{p.status}</Text> : null}
      {big && active ? (
        <HStack spacing={16}>
          <VStack alignment="leading" spacing={0}>
            <Text modifiers={[font({ size: 11 }), foregroundStyle(accent)]}>{p.suhurLabel}</Text>
            <Text modifiers={[font({ size: 18, weight: 'bold' }), foregroundStyle(fg), monospacedDigit()]}>{p.suhurTime}</Text>
          </VStack>
          <VStack alignment="leading" spacing={0}>
            <Text modifiers={[font({ size: 11 }), foregroundStyle(accent)]}>{p.iftarLabel}</Text>
            <Text modifiers={[font({ size: 18, weight: 'bold' }), foregroundStyle(fg), monospacedDigit()]}>{p.iftarTime}</Text>
          </VStack>
        </HStack>
      ) : active ? (
        <Text modifiers={[font({ size: 12 }), foregroundStyle(fg), lineLimit(2), monospacedDigit()]}>{`${p.suhurLabel} ${p.suhurTime} · ${p.iftarLabel} ${p.iftarTime}`}</Text>
      ) : null}
      <Spacer />
      {hasNext && nextRange ? (
        <VStack alignment="leading" spacing={0}>
          <Text modifiers={[font({ size: 11 }), foregroundStyle(accent), lineLimit(1)]}>{`${p.nextLabel} · ${p.nextName} ${p.nextTime}`}</Text>
          <Text timerInterval={nextRange} countsDown modifiers={[font({ size: big ? 16 : 13, weight: 'bold' }), foregroundStyle(fg), monospacedDigit()]} />
        </VStack>
      ) : (
        <Text modifiers={[font({ size: 11 }), foregroundStyle(fg), lineLimit(1)]}>{p?.place || ''}</Text>
      )}
    </VStack>
  );
};

export default createWidget<RamadanWidgetProps>('Ramadan', RamadanWidget);
