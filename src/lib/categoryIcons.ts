import type React from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  Code2,
  Compass,
  GraduationCap,
  HeartHandshake,
  Lightbulb,
  Sparkles,
  TrendingUp,
  Trophy,
  Users,
  Wrench,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Internships: Briefcase,
  'Scholarships & Grants': Award,
  Volunteering: HeartHandshake,
  'Conferences & Events': Calendar,
  Hackathons: Code2,
  'Competitions & Challenges': Trophy,
  Fellowships: Sparkles,
  'Graduate Programmes': GraduationCap,
  'Student Leadership': Users,
  'Training Programmes': BookOpen,
  Workshops: Wrench,
  'Career Development': TrendingUp,
  Entrepreneurship: Lightbulb,
  Other: Compass,
  // Legacy aliases
  Events: Calendar,
  Scholarships: Award,
  Competitions: Trophy,
};

export function getCategoryIcon(
  category?: string
): React.ComponentType<{ className?: string }> {
  if (!category) return Compass;
  return ICON_MAP[category] || Compass;
}
