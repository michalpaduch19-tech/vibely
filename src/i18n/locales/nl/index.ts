import { TranslationDictionary } from '../../types';
import { NL_PART1 } from './part1';
import { NL_PART2 } from './part2';
import { NL_PART3 } from './part3';
import { NL_PART4 } from './part4';
import { NL_PART5 } from './part5';

export const NL_TRANSLATIONS: TranslationDictionary = {
  ...NL_PART1,
  ...NL_PART2,
  ...NL_PART3,
  ...NL_PART4,
  ...NL_PART5,
};
