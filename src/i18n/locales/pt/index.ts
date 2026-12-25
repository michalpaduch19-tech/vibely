import { TranslationDictionary } from '../../types';
import { PT_PART1 } from './part1';
import { PT_PART2 } from './part2';
import { PT_PART3 } from './part3';
import { PT_PART4 } from './part4';
import { PT_PART5 } from './part5';

export const PT_TRANSLATIONS: TranslationDictionary = {
  ...PT_PART1,
  ...PT_PART2,
  ...PT_PART3,
  ...PT_PART4,
  ...PT_PART5,
};
