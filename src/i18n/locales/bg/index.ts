import { TranslationDictionary } from '../../types';
import { BG_PART1 } from './part1';
import { BG_PART2 } from './part2';
import { BG_PART3 } from './part3';
import { BG_PART4 } from './part4';
import { BG_PART5 } from './part5';

export const BG_TRANSLATIONS: TranslationDictionary = {
  ...BG_PART1,
  ...BG_PART2,
  ...BG_PART3,
  ...BG_PART4,
  ...BG_PART5,
};
