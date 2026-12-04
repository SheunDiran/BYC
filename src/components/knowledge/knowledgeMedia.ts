import futureHorizonImg from '../../assets/images/future_vision_hero_backdrop_1795782416188.jpg';
import communityVolunteerImg from '../../assets/images/hero_community_volunteer_1795779549098.jpg';
import scholarshipStudyImg from '../../assets/images/hero_scholarship_study_1795779550715.jpg';
import campusCoverImg from '../../assets/images/home_campus_hero_backdrop_1795782417421.jpg';
import studentsWorkshopImg from '../../assets/images/welcome_students_workshop_1795779547728.jpg';
import type { SectionImageKey } from '../../data/knowledgeArticles.ts';

export interface SectionPhotoAsset {
  src: string;
  alt: string;
}

export const KNOWLEDGE_MEDIA_MAP: Record<SectionImageKey, SectionPhotoAsset> = {
  'cover-forest-campus': {
    src: campusCoverImg,
    alt: 'Young Nigerian university students seated together beneath lush green campus trees collaborating on shared community ideas.',
  },
  'community-action': {
    src: communityVolunteerImg,
    alt: 'Young people participating in a local neighbourhood environmental and community sustainability initiative.',
  },
  'self-study-library': {
    src: scholarshipStudyImg,
    alt: 'Student reflecting and writing with discipline in a sunlit campus study environment.',
  },
  'team-workshop': {
    src: studentsWorkshopImg,
    alt: 'Diverse group of students working together around a workshop table, listening and solving team challenges.',
  },
  'sustainable-future': {
    src: futureHorizonImg,
    alt: 'Sunlit green campus skyline symbolizing long-term sustainable community impact and youth leadership.',
  },
};
