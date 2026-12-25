import { TranslationDictionary } from '../../types';
import { SK_PART1 } from './part1';
import { SK_PART2 } from './part2';
import { SK_PART3 } from './part3';
import { SK_PART4 } from './part4';
import { SK_PART5 } from './part5';

export const SK_TRANSLATIONS: TranslationDictionary = {
  ...SK_PART1,
  ...SK_PART2,
  ...SK_PART3,
  ...SK_PART4,
  ...SK_PART5,
};
