import { TranslationDictionary } from '../../types';
import { UK_PART1 } from './part1';
import { UK_PART2 } from './part2';
import { UK_PART3 } from './part3';
import { UK_PART4 } from './part4';
import { UK_PART5 } from './part5';

export const UK_TRANSLATIONS: TranslationDictionary = {
  ...UK_PART1,
  ...UK_PART2,
  ...UK_PART3,
  ...UK_PART4,
  ...UK_PART5,
};
