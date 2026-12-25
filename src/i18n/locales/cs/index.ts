import { TranslationDictionary } from '../../types';
import { CS_PART1 } from './part1';
import { CS_PART2 } from './part2';
import { CS_PART3 } from './part3';
import { CS_PART4 } from './part4';
import { CS_PART5 } from './part5';

export const CS_TRANSLATIONS: TranslationDictionary = {
  ...CS_PART1,
  ...CS_PART2,
  ...CS_PART3,
  ...CS_PART4,
  ...CS_PART5,
};
