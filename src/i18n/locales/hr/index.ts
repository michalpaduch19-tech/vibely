import { TranslationDictionary } from '../../types';
import { HR_PART1 } from './part1';
import { HR_PART2 } from './part2';
import { HR_PART3 } from './part3';
import { HR_PART4 } from './part4';
import { HR_PART5 } from './part5';

export const HR_TRANSLATIONS: TranslationDictionary = {
  ...HR_PART1,
  ...HR_PART2,
  ...HR_PART3,
  ...HR_PART4,
  ...HR_PART5,
};
