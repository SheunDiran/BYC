import type React from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  Code2,
  Compass,
  FlaskConical,
  Globe,
  GraduationCap,
  HeartHandshake,
  Laptop,
  Lightbulb,
  Plane,
  Rocket,
  Sparkles,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { normalizeOpportunityCategory } from '../shared/types.ts';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Scholarships: Award,
  Grants: Wallet,
  Fellowships: Sparkles,
  Internships: Briefcase,
  'Graduate Trainee Programmes': GraduationCap,
  Competitions: Trophy,
  Hackathons: Code2,
  Bootcamps: Laptop,
  Workshops: Wrench,
  Conferences: Calendar,
  'Student Events': Calendar,
  'Exchange Programmes': Globe,
  'Study Abroad Opportunities': Plane,
  'Research Opportunities': FlaskConical,
  Volunteering: HeartHandshake,
  'Leadership Programmes': Users,
  'Entrepreneurship Programmes': Lightbulb,
  'Accelerator Programmes': Rocket,
  'Mentorship Programmes': TrendingUp,
  Awards: Award,
  'Other Opportunities': Compass,
  'Training Programmes': BookOpen,
};

export function getCategoryIcon(
  category?: string
): React.ComponentType<{ className?: string }> {
  if (!category) return Compass;
  const canonical = normalizeOpportunityCategory(category);
  return ICON_MAP[category] || ICON_MAP[canonical] || Compass;
}
