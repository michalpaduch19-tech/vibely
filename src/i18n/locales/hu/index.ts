import { TranslationDictionary } from '../../types';
import { HU_PART1 } from './part1';
import { HU_PART2 } from './part2';
import { HU_PART3 } from './part3';
import { HU_PART4 } from './part4';
import { HU_PART5 } from './part5';

export const HU_TRANSLATIONS: TranslationDictionary = {
  ...HU_PART1,
  ...HU_PART2,
  ...HU_PART3,
  ...HU_PART4,
  ...HU_PART5,
};
