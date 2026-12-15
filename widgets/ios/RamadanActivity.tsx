import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { font, foregroundStyle, lineLimit, monospacedDigit, padding } from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';
import type { RamadanActivityProps } from '../../src/lib/ramadan-widget';

/**
 * Activité en direct Ramadan (iPhone) : Dynamic Island et écran verrouillé.
 * Iftar pendant le jeûne, fin du suhur pendant la nuit, plus le jour (Jour X / N).
 * Le minuteur est celui du système : l’app n’a pas besoin de rester ouverte pour compter.
 */
const RamadanActivity = (p: RamadanActivityProps, env: LiveActivityEnvironment) => {
  'widget';
  const accent = env.isLuminanceReduced ? '#FFFFFF' : '#3DBE8B';
  const gold = '#D9B65C';
  const night = p?.phase === 'night';
  const icon = night ? 'moon.stars.fill' : 'sunset.fill';
  const title = p?.title || 'Ramadan';
  const name = p?.name || '';
  const time = p?.time || '';
  const day = p?.dayLabel || title;
  const status = p?.status || '';
  const has = !!p && p.at > p.from;
  const range = { lower: new Date(has ? p.from : Date.now()), upper: new Date(has ? p.at : Date.now()) };
  return {
    banner: (
      <HStack spacing={12} modifiers={[padding({ all: 14 })]}>
        <Image systemName={icon} color={gold} />
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(accent)]}>{day}</Text>
          <Text modifiers={[font({ size: 18, weight: 'bold' }), lineLimit(1)]}>{name ? `${name} · ${time}` : title}</Text>
          <Text modifiers={[font({ size: 11 }), lineLimit(1)]}>{status}</Text>
        </VStack>
        <Spacer />
        {has ? <Text timerInterval={range} countsDown modifiers={[font({ size: 22, weight: 'bold' }), monospacedDigit(), foregroundStyle(accent)]} /> : null}
      </HStack>
    ),
    compactLeading: <Image systemName={icon} color={gold} />,
    compactTrailing: has ? <Text timerInterval={range} countsDown modifiers={[monospacedDigit(), font({ size: 13 })]} /> : <Text modifiers={[font({ size: 12 })]}>{time}</Text>,
    minimal: <Image systemName={icon} color={gold} />,
    expandedLeading: (
      <VStack alignment="leading" modifiers={[padding({ all: 8 })]}>
        <Image systemName={icon} color={gold} />
        <Text modifiers={[font({ size: 13, weight: 'semibold' }), lineLimit(1)]}>{day}</Text>
      </VStack>
    ),
    expandedTrailing: (
      <VStack alignment="trailing" modifiers={[padding({ all: 8 })]}>
        <Text modifiers={[font({ size: 18, weight: 'bold' }), monospacedDigit()]}>{time}</Text>
        {has ? <Text timerInterval={range} countsDown modifiers={[font({ size: 12 }), monospacedDigit(), foregroundStyle(accent)]} /> : null}
      </VStack>
    ),
    expandedBottom: <Text modifiers={[font({ size: 11 }), lineLimit(1), padding({ horizontal: 8 })]}>{`${status}${p?.place ? ` · ${p.place}` : ''}`}</Text>,
  };
};

export default createLiveActivity<RamadanActivityProps>('RamadanActivity', RamadanActivity);
