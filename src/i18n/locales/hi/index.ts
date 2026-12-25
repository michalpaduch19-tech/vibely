import { TranslationDictionary } from '../../types';
import { HI_PART1 } from './part1';
import { HI_PART2 } from './part2';
import { HI_PART3 } from './part3';
import { HI_PART4 } from './part4';
import { HI_PART5 } from './part5';

export const HI_TRANSLATIONS: TranslationDictionary = {
  ...HI_PART1,
  ...HI_PART2,
  ...HI_PART3,
  ...HI_PART4,
  ...HI_PART5,
};
