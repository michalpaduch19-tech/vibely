import React, { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { useRouter } from '../../context/RouterContext';
import { fetchUserVisibleCirclesForProfile } from '../../services/circles/circleRepository';
import {
  CIRCLE_ACCENT_STYLES,
  getCircleCategoryLabel,
  type CircleRecord,
} from '../../types/circles';

interface CircleProfilePreviewProps {
  profileUid: string;
  isPl: boolean;
}

export function CircleProfilePreview(_props: CircleProfilePreviewProps) {
  return null;
}
