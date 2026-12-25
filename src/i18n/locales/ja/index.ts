import { TranslationDictionary } from '../../types';
import { JA_PART1 } from './part1';
import { JA_PART2 } from './part2';
import { JA_PART3 } from './part3';
import { JA_PART4 } from './part4';
import { JA_PART5 } from './part5';

export const JA_TRANSLATIONS: TranslationDictionary = {
  ...JA_PART1,
  ...JA_PART2,
  ...JA_PART3,
  ...JA_PART4,
  ...JA_PART5,
};
