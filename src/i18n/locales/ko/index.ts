import { TranslationDictionary } from '../../types';
import { KO_PART1 } from './part1';
import { KO_PART2 } from './part2';
import { KO_PART3 } from './part3';
import { KO_PART4 } from './part4';
import { KO_PART5 } from './part5';

export const KO_TRANSLATIONS: TranslationDictionary = {
  ...KO_PART1,
  ...KO_PART2,
  ...KO_PART3,
  ...KO_PART4,
  ...KO_PART5,
};
