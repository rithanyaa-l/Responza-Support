import { describe, expect, it } from 'vitest';
import { customerNameOf, moduleOf, rankTemplates, tokens } from './matcher.js';

const t = (id: string, title: string, keywords: string[], module = '', type = 'text') => ({ id, title, keywords, module, type });

describe('matcher', () => {
  it('normalises "not working" phrases and log in variants', () => {
    expect(tokens("The page isn't working after log in")).toEqual(expect.arrayContaining(['notworking', 'login']));
  });

  it('ranks keyword and synonym matches first', () => {
    const list = [
      t('a', 'Login / password reset', ['login', 'password']),
      t('b', 'Payment / refund', ['refund', 'invoice']),
      t('c', 'Slow performance', ['slow']),
    ];
    const r = rankTemplates(list, 'I was charged twice and need my money back, please refund');
    expect(r[0]?.template.id).toBe('b');
    expect(r[0]?.hits).toContain('refund');
  });

  it('gives a module bonus and prefers text over voice on ties', () => {
    const list = [t('v', 'Report issue', ['report'], 'FIS', 'voice'), t('x', 'Report issue', ['report'], 'FIS', 'text')];
    const r = rankTemplates(list, 'FIS report is wrong');
    expect(r[0]?.template.id).toBe('x');
    expect(r[0]?.moduleHit).toBe(true);
  });

  it('detects module and customer name', () => {
    expect(moduleOf('Module x is not working')).toBe('Module X');
    expect(moduleOf('Hi, the completion report is not opening')).toBe('the completion report');
    expect(customerNameOf('Hi, my name is Priya and the report fails')).toBe('Priya');
    expect(customerNameOf('Please help, Thanks')).toBe('');
  });
});
