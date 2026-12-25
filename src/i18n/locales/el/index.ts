import { TranslationDictionary } from '../../types';
import { EL_PART1 } from './part1';
import { EL_PART2 } from './part2';
import { EL_PART3 } from './part3';
import { EL_PART4 } from './part4';
import { EL_PART5 } from './part5';

export const EL_TRANSLATIONS: TranslationDictionary = {
  ...EL_PART1,
  ...EL_PART2,
  ...EL_PART3,
  ...EL_PART4,
  ...EL_PART5,
};
