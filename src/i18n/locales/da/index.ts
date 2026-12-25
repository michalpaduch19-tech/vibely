import { TranslationDictionary } from '../../types';
import { DA_PART1 } from './part1';
import { DA_PART2 } from './part2';
import { DA_PART3 } from './part3';
import { DA_PART4 } from './part4';
import { DA_PART5 } from './part5';

export const DA_TRANSLATIONS: TranslationDictionary = {
  ...DA_PART1,
  ...DA_PART2,
  ...DA_PART3,
  ...DA_PART4,
  ...DA_PART5,
};
