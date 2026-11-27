import { Fields, isNodeId } from './loops.js';

const format = 'aftertaste-loop-cards/v1';
const colors = ['theme', 'green', 'red', 'yellow'] as const;

export interface LoopCard {
  id: string;
  name: string;
  category: string;
  color: typeof colors[number];
  body: string;
  preview?: string;
}

export interface LoopTrade {
  id: string;
  node: string;
  input: { card: string; use: 'show' | 'consume' } | null;
  outputs: string[];
  destination?: string;
}

export interface LoopCards {
  format: typeof format;
  cards: LoopCard[];
  initial_cards: string[];
  trades: LoopTrade[];
}

export function loopCardsPath(id: string) {
  return `docs/aftertaste/loops/${id}/current/cards.json`;
}

export function parseLoopCards(value: unknown, steps: readonly string[], path: string, saved = false): LoopCards {
  const v = new Fields(saved ? 'LOOP_CARDS_INVALID' : 'LOOP_CARDS_INPUT_INVALID', path);
  function object(value: unknown, required: string[], optional: string[], field: string) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return v.fail(field, 'OBJECT');
    const data = value as Record<string, unknown>;
    for (const key of required) if (!Object.hasOwn(data, key)) v.fail(field + '.' + key, 'REQUIRED');
    for (const key of Object.keys(data)) if (!required.includes(key) && !optional.includes(key)) v.fail(field + '.' + key, 'UNKNOWN_FIELD');
    return data;
  }
  function uniqueId(value: unknown, seen: Set<string>, field: string) {
    if (!isNodeId(value)) return v.fail(field, 'ID');
    v.unique(seen, value, field);
    return value;
  }
  function line(value: unknown, field: string) {
    const text = v.text(value, field);
    if (/[\r\n\u2028\u2029]/u.test(text)) v.fail(field, 'SINGLE_LINE');
    return text;
  }

  const data = object(value, ['format', 'cards', 'initial_cards', 'trades'], [], '$');
  if (data.format !== format) v.fail('$.format', 'FORMAT');
  const cardIds = new Set<string>();
  const cards = v.array(data.cards, '$.cards').map((value, index): LoopCard => {
    const field = `$.cards[${index}]`;
    const card = object(value, ['id', 'name', 'category', 'color', 'body'], ['preview'], field);
    const id = uniqueId(card.id, cardIds, field + '.id');
    const color = colors.find(color => color === card.color) ?? v.fail(field + '.color', 'COLOR');
    return { id, color, name: line(card.name, field + '.name'), category: line(card.category, field + '.category'),
      body: v.text(card.body, field + '.body'),
      ...(Object.hasOwn(card, 'preview') && { preview: line(card.preview, field + '.preview') }) };
  });
  function cardRef(value: unknown, field: string) {
    if (typeof value !== 'string' || !cardIds.has(value)) return v.fail(field, 'CARD_REFERENCE');
    return value;
  }
  function references(value: unknown, field: string) {
    const seen = new Set<string>();
    return v.array(value, field).map((item, index) => {
      const at = `${field}[${index}]`, id = cardRef(item, at);
      v.unique(seen, id, at);
      return id;
    });
  }

  const initial_cards = references(data.initial_cards, '$.initial_cards');
  const tradeIds = new Set<string>(), matches = new Set<string>(), nodes = new Set(steps);
  const trades = v.array(data.trades, '$.trades').map((value, index): LoopTrade => {
    const field = `$.trades[${index}]`;
    const trade = object(value, ['id', 'node', 'input', 'outputs'], ['destination'], field);
    const id = uniqueId(trade.id, tradeIds, field + '.id');
    const node = typeof trade.node === 'string' && nodes.has(trade.node) ? trade.node : v.fail(field + '.node', 'NODE_REFERENCE');
    const outputs = references(trade.outputs, field + '.outputs');
    if (trade.input === null) {
      if (!outputs.length) v.fail(field + '.outputs', 'SOURCE_REQUIRES_OUTPUT');
      if (Object.hasOwn(trade, 'destination')) v.fail(field + '.destination', 'ONLY_FOR_CONSUME_WITHOUT_OUTPUT');
      return { id, node, input: null, outputs };
    }
    const valueIn = object(trade.input, ['card', 'use'], [], field + '.input');
    const card = cardRef(valueIn.card, field + '.input.card');
    const use = valueIn.use === 'show' || valueIn.use === 'consume' ? valueIn.use : v.fail(field + '.input.use', 'USE');
    const match = node + '/' + card;
    if (matches.has(match)) v.fail(field + '.input.card', 'AMBIGUOUS_DROP');
    matches.add(match);
    if (!outputs.length) {
      if (use !== 'consume') v.fail(field + '.input.use', 'SINK_REQUIRES_CONSUME');
      return { id, node, input: { card, use }, outputs, destination: v.text(trade.destination, field + '.destination') };
    }
    if (Object.hasOwn(trade, 'destination')) v.fail(field + '.destination', 'ONLY_FOR_CONSUME_WITHOUT_OUTPUT');
    return { id, node, input: { card, use }, outputs };
  });
  return { format, cards, initial_cards, trades };
}
