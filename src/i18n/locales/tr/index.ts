import { TranslationDictionary } from '../../types';
import { TR_PART1 } from './part1';
import { TR_PART2 } from './part2';
import { TR_PART3 } from './part3';
import { TR_PART4 } from './part4';
import { TR_PART5 } from './part5';

export const TR_TRANSLATIONS: TranslationDictionary = {
  ...TR_PART1,
  ...TR_PART2,
  ...TR_PART3,
  ...TR_PART4,
  ...TR_PART5,
};
