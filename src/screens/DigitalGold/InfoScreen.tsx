import React, {memo, useCallback, useEffect, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Enter, Flip, glassStyles, HalfTurn, Icon, Reveal, Shine, Text} from '../../components/atoms';
import {Card} from '../../components/molecules';
import {ListLayout} from '../../components/templates/ListLayout';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {AUGMONT_PAGES, GoldText} from '../../data/augmont';
import type {ScreenProps} from '../../navigation/types';
import {radius, size, space} from '../../theme';
import {AugmontLogo, MetalCoin} from './parts';

/** One card: a title or a clause number, and what belongs to it. */
interface Block {key: string; title?: string; /** Number of a clause. */ no?: number; lines: GoldText[]}
export const toBlocks = (texts: readonly GoldText[]): Block[] => {
  const out: Block[] = [];
  let no = 0;
  for (const line of texts) {
    const [kind, words] = line;
    const last = out[out.length - 1];
    if (kind === 'title') {out.push({key: `${out.length}`, title: words, lines: []});}
    else if (kind === 'clause') {out.push({key: `${out.length}`, no: ++no, lines: [['text', words]]});}
    // A text after a clause is not a part of that clause.
    else if (!last || (kind === 'text' && last.no)) {out.push({key: `${out.length}`, lines: [line]});}
    else {last.lines.push(line);}
  }
  return out;
};
const BLOCKS = {about: toBlocks(AUGMONT_PAGES.about.texts), faqs: toBlocks(AUGMONT_PAGES.faqs.texts), terms: toBlocks(AUGMONT_PAGES.terms.texts)};
const keyOf = (b: Block) => b.key;

/** Augmont's words are in English only, so they are `raw`: never translated. */
const Lines = ({lines}: {lines: GoldText[]}) => {
  let part = 0;
  return (
    <>
      {lines.map(([kind, words], i) => (kind === 'text' ? <Text key={i} raw color="soft">{words}</Text> : (
        <View key={i} style={styles.line}>
          {kind === 'part' ? <Text raw color="copperHi">{`${++part}.`}</Text> : <View style={[styles.dot, glassStyles.bar]} />}
          <Text raw color="soft" style={styles.grow}>{words}</Text>
        </View>
      )))}
    </>
  );
};

/** The coins turn in and light crosses the card once. */
const Hero = memo(({hint}: {hint?: string}) => (
  <Enter delay={0}>
    <View style={[styles.hero, glassStyles.goldTint]}>
      <Shine turn={0} delay={700} />
      <View style={styles.coins}>
        <Flip turn={0} delay={150}><MetalCoin metal="gold" s={size.coinLg} /></Flip>
        <View style={styles.behind}><Flip turn={0} delay={300}><MetalCoin metal="silver" s={size.coinLg} /></Flip></View>
      </View>
      <AugmontLogo />
      {hint ? <Text variant="small" color="muted" center>{hint}</Text> : null}
    </View>
  </Enter>
));

/** Cards on the first page come in one after the other. Later ones are there at once, so scrolling costs nothing extra. */
const LEAD = 6;
/** When each card comes in. The list draws far cards again later, so one that has been shown is set to null. */
type Delays = Map<string, number | null>;
const useDelay = (key: string, delays: Delays) => {
  const [delay] = useState(() => delays.get(key) ?? null);
  useEffect(() => {delays.set(key, null);}, [delays, key]);
  return delay;
};
const makeDelays = (blocks: Block[]): Delays => new Map(blocks.slice(0, LEAD).map((b, i) => [b.key, 160 + i * 70]));

const Clause = memo(({block, delays}: {block: Block; delays: Delays}) => (
  <Enter delay={useDelay(block.key, delays)}>
    <Card>
      {block.title ? <Text raw variant="h3" color="copperHi" accessibilityRole="header">{block.title}</Text> : null}
      {block.no ? (
        <View style={styles.clause}>
          <View style={[styles.number, glassStyles.goldTint]}><Text raw variant="bodyBold" color="copperHi">{`${block.no}`}</Text></View>
          <View style={styles.words}><Lines lines={block.lines} /></View>
        </View>
      ) : <Lines lines={block.lines} />}
    </Card>
  </Enter>
));

const Question = memo(({block, open, onToggle, delays}: {block: Block; open: boolean; onToggle: (key: string) => void; delays: Delays}) => (
  <Enter delay={useDelay(block.key, delays)}>
    <Card style={open ? glassStyles.goldTint : undefined}>
      <Pressable accessibilityRole="button" accessibilityLabel={block.title} accessibilityState={{expanded: open}} onPress={() => onToggle(block.key)} style={styles.question}>
        <Text raw variant="bodyBold" color={open ? 'copperHi' : 'text'} style={styles.grow}>{block.title}</Text>
        <HalfTurn on={open}><View style={styles.down}><Icon name="right" color="copperHi" /></View></HalfTurn>
      </Pressable>
      {open ? <Enter delay={0} rise={-8} style={styles.answer}><Lines lines={block.lines} /></Enter> : null}
    </Card>
  </Enter>
));

interface PageProps {title: string; onBack: () => void}
const About = ({title, onBack}: PageProps) => (
  <ScreenLayout title={title} onBack={onBack} motion>
    <Hero />
    {BLOCKS.about.map(b => (
      <Reveal key={b.key}>
        <Card>
          {b.title ? <><Text raw variant="h3" color="copperHi" accessibilityRole="header">{b.title}</Text><View style={[styles.rule, glassStyles.mark]} /></> : null}
          <Lines lines={b.lines} />
        </Card>
      </Reveal>
    ))}
  </ScreenLayout>
);

const Faqs = ({title, onBack}: PageProps) => {
  const [delays] = useState(() => makeDelays(BLOCKS.faqs));
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = useCallback((key: string) => setOpen(was => {
    const now = new Set(was);
    if (!now.delete(key)) {now.add(key);}
    return now;
  }), []);
  // Only the question that was tapped gets new props, so only that one is drawn again.
  const row = useCallback(({item}: {item: Block}) => <Question block={item} open={open.has(item.key)} onToggle={toggle} delays={delays} />, [open, toggle, delays]);
  return <ListLayout title={title} onBack={onBack} data={BLOCKS.faqs} keyOf={keyOf} renderItem={row} gap="md"><Hero hint="Tap a question to see the answer." /></ListLayout>;
};

const Terms = ({title, onBack}: PageProps) => {
  const [delays] = useState(() => makeDelays(BLOCKS.terms));
  const row = useCallback(({item}: {item: Block}) => <Clause block={item} delays={delays} />, [delays]);
  return <ListLayout title={title} onBack={onBack} data={BLOCKS.terms} keyOf={keyOf} renderItem={row} gap="md"><Hero /></ListLayout>;
};

const PAGES = {about: About, faqs: Faqs, terms: Terms};
/** Augmont's texts. The long pages draw only the cards near the visible part. */
export const GoldInfoScreen = ({navigation, route}: ScreenProps<'GoldInfo'>) => {
  const Page = PAGES[route.params.page];
  return <Page title={AUGMONT_PAGES[route.params.page].title} onBack={() => navigation.goBack()} />;
};
const styles = StyleSheet.create({
  hero: {borderRadius: radius.xl, padding: space.xl, gap: space.md, alignItems: 'center', overflow: 'hidden'},
  coins: {flexDirection: 'row'},
  behind: {marginLeft: -space.md},
  line: {flexDirection: 'row', gap: space.sm},
  /** In the middle of the first line of text. */
  dot: {width: size.dot, height: size.dot, borderRadius: radius.pill, marginTop: space.sm},
  grow: {flex: 1},
  rule: {width: size.iconBox, height: space.xxs, borderRadius: radius.pill, marginBottom: space.xs},
  clause: {flexDirection: 'row', gap: space.md},
  number: {width: size.buttonSm, height: size.buttonSm, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center'},
  words: {flex: 1, gap: space.sm, paddingTop: space.sm},
  question: {flexDirection: 'row', alignItems: 'center', gap: space.md},
  down: {transform: [{rotate: '90deg'}]},
  answer: {gap: space.sm, paddingTop: space.xs},
});
