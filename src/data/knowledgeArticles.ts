export type ArticleMode = 'read' | 'listen' | 'cinematic';

export type VisualEmbedKey =
  | 'sdgs-17'
  | 'five-ps'
  | 'self-leadership-circle'
  | 'seven-gemstones'
  | 'leadership-stories'
  | 'purpose-to-impact';

export type SectionImageKey =
  | 'cover-forest-campus'
  | 'community-action'
  | 'self-study-library'
  | 'team-workshop'
  | 'sustainable-future';

export interface ArticleParagraph {
  id: string;
  text: string;
  pullQuote?: boolean;
  emphasisStatement?: boolean;
  embedAfter?: VisualEmbedKey;
}

export interface ArticleSection {
  id: string;
  number: string;
  shortTitle: string;
  title: string;
  introNote: string;
  imageKey: SectionImageKey;
  imageCaption: string;
  cinematicQuestion: string;
  cinematicStatement: string;
  narrationIntro: string;
  paragraphs: ArticleParagraph[];
}

export interface KnowledgeArticle {
  slug: string;
  publicationTag: string;
  categoryLabel: string;
  title: string;
  subtitle: string;
  editorialDescription: string;
  coverImageKey: SectionImageKey;
  publishedLabel: string;
  wordCount: number;
  readingTimeMinutes: number;
  openingHookQuestion: string;
  closingStatement: string;
  sections: ArticleSection[];
}

const RAW_SECTIONS: ArticleSection[] = [
  {
    id: 'young-leaders-big-questions',
    number: '01',
    shortTitle: 'Young Leaders, Big Questions',
    title: '1. Young Leaders, Big Questions: What Kind of World Are We Building?',
    introNote:
      'From noticing everyday community challenges to understanding how 17 interconnected Sustainable Development Goals frame shared responsibility.',
    imageKey: 'community-action',
    imageCaption:
      'Fig. 1 — Student volunteers collaborating on local environmental and community initiatives.',
    cinematicQuestion: 'No title. No budget. Now what?',
    cinematicStatement: 'Leadership begins by noticing what needs to change and choosing to contribute.',
    narrationIntro:
      'Chapter One. Young Leaders, Big Questions: What Kind of World Are We Building?',
    paragraphs: [
      {
        id: 's1-p1',
        text: 'Imagine walking into a room and being asked a simple question: “No title. No budget. Now what?”',
        pullQuote: true,
      },
      {
        id: 's1-p2',
        text: 'Perhaps there is a long registration queue, people are confused, and nobody seems willing to take responsibility. You notice the problem. Do you wait for someone in charge to step in, or do you find a way to help?',
      },
      {
        id: 's1-p3',
        text: 'It sounds like a small decision, but it raises a much bigger question: what does it really mean to be a leader?',
      },
      {
        id: 's1-p4',
        text: 'This is one of the ideas at the heart of Young Leaders Tribe and the wider Take The Lead 3.0 experience: young people do not have to wait until they occupy important positions before they can make a difference. Leadership can begin with noticing what needs to change, taking initiative and being willing to contribute.',
      },
      {
        id: 's1-p5',
        text: 'But leadership is not only about what happens within a team, school or organisation. It is also about the world we are helping to build.',
      },
      {
        id: 's1-p6',
        text: 'Across Nigeria and beyond, young people encounter challenges that are difficult to ignore. Families struggle with rising living costs. Some communities lack reliable access to clean water and electricity. Many young people face limited employment opportunities, while others experience barriers to quality education. Poor waste management, insecurity, inequality and environmental degradation affect the way people live every day.',
      },
      {
        id: 's1-p7',
        text: 'These problems may seem too large for one person to influence. Yet they are connected to a global commitment known as the Sustainable Development Goals (SDGs).',
      },
      {
        id: 's1-p8',
        text: 'Adopted by United Nations Member States in 2015 as part of the 2030 Agenda for Sustainable Development, the SDGs are 17 shared goals designed to improve lives, protect the planet and create a fairer, more peaceful and prosperous world. In simple terms, they describe the kind of future we want and the problems we must work together to solve.',
      },
      {
        id: 's1-p9',
        text: 'The goals cover almost every part of human life. They include ending poverty (Goal 1), ending hunger (Goal 2), improving health and well-being (Goal 3), and providing quality education (Goal 4). They call for gender equality (Goal 5), clean water and sanitation (Goal 6), and affordable, reliable and clean energy (Goal 7).',
      },
      {
        id: 's1-p10',
        text: 'They also focus on decent work and economic growth (Goal 8), industry, innovation and infrastructure (Goal 9), and reducing inequalities (Goal 10). They ask us to build sustainable cities and communities (Goal 11), use resources responsibly (Goal 12), and take action against climate change (Goal 13).',
      },
      {
        id: 's1-p11',
        text: 'The remaining goals remind us to protect life below water (Goal 14) and life on land (Goal 15), promote peace, justice and strong institutions (Goal 16), and strengthen partnerships to make all the other goals possible (Goal 17).',
      },
      {
        id: 's1-p12',
        text: 'That is all seventeen: not seventeen unrelated ideas, but different parts of one shared responsibility.',
        embedAfter: 'sdgs-17',
      },
      {
        id: 's1-p13',
        text: 'Consider a community struggling with poor waste disposal. It may appear to be only an environmental problem, but it can also affect public health, the safety of neighbourhoods, access to clean water and the well-being of people who depend on the environment for their livelihoods. Addressing it may require residents, local authorities, businesses, schools and environmental organisations to work together.',
      },
      {
        id: 's1-p14',
        text: 'This is why the SDGs are interconnected. Progress in one area can support progress in several others.',
      },
      {
        id: 's1-p15',
        text: 'The United Nations describes this vision through five broad areas: People, Planet, Prosperity, Peace and Partnership. They remind us that development is not simply about building more roads, increasing income or introducing new technology. It is about improving people’s lives while protecting the resources and relationships that make a better future possible.',
        embedAfter: 'five-ps',
      },
      {
        id: 's1-p16',
        text: 'However, setting goals is not the same as achieving them. The United Nations’ 2026 progress report recognises that important gains have been made since 2015, but progress remains uneven and insufficient. There is still considerable work to do before 2030.',
      },
      {
        id: 's1-p17',
        text: 'And this brings us back to leadership. Who notices the problems? Who brings people together? Who challenges ineffective practices? Who turns promises into action?',
      },
      {
        id: 's1-p18',
        text: 'A better future needs more than goals. It needs people willing to lead the work of achieving them.',
        pullQuote: true,
      },
    ],
  },
  {
    id: 'learn-to-lead-yourself',
    number: '02',
    shortTitle: 'Lead Yourself First',
    title: '2. Before You Lead Others, Learn to Lead Yourself',
    introNote:
      'Self-awareness, purpose over titles, daily integrity, and overcoming hesitation before stepping into responsibility.',
    imageKey: 'self-study-library',
    imageCaption:
      'Fig. 2 — Reflection, personal discipline, and clear purpose precede leading any team.',
    cinematicQuestion: 'What guides you before anyone gives you a title?',
    cinematicStatement: 'Before you lead others, learn to lead yourself.',
    narrationIntro: 'Chapter Two. Before You Lead Others, Learn to Lead Yourself.',
    paragraphs: [
      {
        id: 's2-p1',
        text: 'Leadership is often associated with titles: president, director, team lead, coordinator or founder. These positions can provide opportunities to influence others, but they do not automatically make someone a good leader.',
      },
      {
        id: 's2-p2',
        text: 'A person can occupy an important position and still struggle with responsibility, integrity or accountability. Another person may have no official title but consistently demonstrate the courage, discipline and initiative that leadership requires.',
      },
      {
        id: 's2-p3',
        text: 'This distinction became particularly important during the first stage of Take The Lead 3.0: Leading Yourself. The experience challenged participants to look inward before attempting to lead others. It explored self-awareness, identity, purpose, discipline, integrity and personal growth. The idea was straightforward: before you can guide people towards a direction, you must first understand what guides you.',
      },
      {
        id: 's2-p4',
        text: "One of the central conversations drew from Simon Sinek's Start With Why. Through the idea of the Golden Circle, participants explored three questions: Why do you do what you do? How do you demonstrate that belief? And what do you actually do?",
      },
      {
        id: 's2-p5',
        text: 'It is easy to focus on the WHAT. We talk about our projects, positions, achievements and plans. But the WHY gives those things meaning. It helps us understand what we stand for and why anyone else should believe in what we are trying to achieve.',
        embedAfter: 'self-leadership-circle',
      },
      {
        id: 's2-p6',
        text: 'For a student leading a project, the difference is significant. It is one thing to say, "I want to organise a programme." It is another to understand the problem the programme is meant to solve, the people it should serve and the change it hopes to create.',
      },
      {
        id: 's2-p7',
        text: 'Purpose, however, cannot survive on words alone. It must show up in our decisions.',
      },
      {
        id: 's2-p8',
        text: "This is where the daily reflections from The Maxwell Daily Reader added another dimension to the experience. Discussions around integrity and trust, managing emotions, developing leadership daily, making others feel valued, working as a team, keeping one's word and understanding people's stories brought leadership down to everyday behaviour.",
      },
      {
        id: 's2-p9',
        text: 'Trust, for instance, is not built by announcing that you are trustworthy. It develops when your actions consistently support your words. People notice whether you keep commitments, take responsibility for mistakes and treat others fairly, even when there is no recognition attached.',
      },
      {
        id: 's2-p10',
        text: 'The programme also challenged the idea that leadership is something people suddenly become. It is developed through repeated choices: showing up, learning, accepting correction and doing what needs to be done even when motivation is low.',
      },
      {
        id: 's2-p11',
        text: "That conversation connected naturally with Steven Pressfield's The War of Art, particularly the struggle against resistance: the fear, excuses and hesitation that can prevent people from starting meaningful work. Having an idea is one thing; finding the discipline to act on it is another.",
      },
      {
        id: 's2-p12',
        text: 'For young Nigerians navigating school, work, financial pressure and personal responsibilities, this lesson is especially relevant. Many people are waiting for the right connections, better resources, more confidence or perfect conditions. Sometimes those things genuinely matter. But sometimes, the first obstacle is the decision to keep postponing what we already have the ability to begin.',
      },
      {
        id: 's2-p13',
        text: 'Leading yourself does not mean having everything figured out. It means being honest about where you are, taking responsibility for your growth and refusing to let fear make every decision for you.',
      },
      {
        id: 's2-p14',
        text: 'Leadership begins long before anyone gives you a position. It begins with the person you choose to become.',
        pullQuote: true,
      },
    ],
  },
  {
    id: 'learning-to-move-with-people',
    number: '03',
    shortTitle: 'Move With People',
    title: '3. Leadership Is Not a Solo Journey: Learning to Move With People',
    introNote:
      'Communication, emotional intelligence, the seven gemstone teams, Pressure Room mediation, and balancing empathy with accountability.',
    imageKey: 'team-workshop',
    imageCaption:
      'Fig. 3 — Pressure Room discussions and collaborative teamwork turn distinct strengths into shared execution.',
    cinematicQuestion: 'How do distinct people move forward together without losing trust?',
    cinematicStatement: 'Good leadership requires empathy without avoiding accountability.',
    narrationIntro:
      'Chapter Three. Leadership Is Not a Solo Journey: Learning to Move With People.',
    paragraphs: [
      {
        id: 's3-p1',
        text: 'If leading yourself is about understanding your responsibility, leading with others is about recognising that meaningful progress rarely happens alone.',
      },
      {
        id: 's3-p2',
        text: 'A leader may have a brilliant idea, but without communication, cooperation and trust, that idea can easily remain an idea. People have different personalities, experiences, opinions and ways of approaching problems. Bringing them together requires more than assigning tasks.',
      },
      {
        id: 's3-p3',
        text: 'The second stage of Take The Lead 3.0, Leading With Others, explored this reality through communication, emotional intelligence, conflict resolution, collaboration, service, resilience, creativity and humility.',
      },
      {
        id: 's3-p4',
        text: 'The seven gemstone teams gave these qualities a memorable identity. Diamond represented communication; Ruby, emotional intelligence; Sapphire, conflict resolution; Emerald, collaboration; Pearl, service leadership; Onyx, resilience; and Alexandrite, creativity and humility.',
        embedAfter: 'seven-gemstones',
      },
      {
        id: 's3-p5',
        text: 'Each quality offered a different perspective, but the bigger lesson was that effective leadership needs them to work together.',
      },
      {
        id: 's3-p6',
        text: 'Communication, for example, is not simply about speaking confidently or being the loudest person in a room. It also involves listening, understanding what others are saying and making sure that people can contribute meaningfully.',
      },
      {
        id: 's3-p7',
        text: 'Emotional intelligence helps a leader recognise how emotions influence decisions and relationships. Conflict resolution reminds us that disagreements are not always signs of failure; when handled fairly, they can lead to better understanding. Collaboration teaches us to value contributions beyond our own, while service leadership shifts attention from personal recognition to the needs of the people we lead.',
      },
      {
        id: 's3-p8',
        text: "These ideas became more practical through the programme's Pressure Room sessions, where teams examined leadership situations, discussed possible responses and presented their thinking under time pressure.",
      },
      {
        id: 's3-p9',
        text: 'One scenario challenged Team Diamond to consider a project team facing a difficult deadline. Two members disagreed, another had become disengaged, and the rest of the team were losing motivation. The question was not simply how to finish the project. It was how to address the people problems without abandoning the responsibility to deliver.',
      },
      {
        id: 's3-p10',
        text: 'The response required two things at once: rebuilding trust through honest conversations and fair mediation, while also reviewing the work, clarifying responsibilities and making sure every task had someone accountable for it.',
      },
      {
        id: 's3-p11',
        text: 'That balance matters. A leader who focuses only on the deadline may overlook the people carrying the work. A leader who focuses only on keeping everyone comfortable may fail to address responsibilities that still need to be fulfilled.',
      },
      {
        id: 's3-p12',
        text: 'Good leadership requires empathy without avoiding accountability.',
        pullQuote: true,
      },
      {
        id: 's3-p13',
        text: 'This lesson extends beyond programme activities. Think about a student association planning an event, a group of friends building a business, a community organising a sanitation exercise or a workplace handling a difficult project. Different opinions will emerge. Some people will contribute more visibly than others. Plans may change. People may become frustrated.',
      },
      {
        id: 's3-p14',
        text: 'The question is whether the leader can listen without becoming defensive, address disagreements without humiliating people and keep the group moving towards a shared purpose.',
      },
      {
        id: 's3-p15',
        text: 'It also means understanding that leadership is service. People are not simply resources to be used to achieve a target. They are individuals whose abilities, experiences and well-being matter.',
      },
      {
        id: 's3-p16',
        text: 'This is particularly important when we consider the SDGs. Reducing inequality, improving education, promoting gender equality and building peaceful communities require people who can work across differences. Goal 17, Partnerships for the Goals, makes this responsibility especially clear: no single person, organisation or country can achieve sustainable development alone.',
      },
      {
        id: 's3-p17',
        text: 'The strength of a leader is not measured only by how far they can go alone, but also by how many people they can help move forward together.',
        pullQuote: true,
      },
    ],
  },
  {
    id: 'good-intentions-to-real-impact',
    number: '04',
    shortTitle: 'From Intentions to Impact',
    title: '4. From Good Intentions to Real Impact: Building a Sustainable Future',
    introNote:
      'Resourcefulness in action, Wangari Maathai and William Kamkwamba, local SDG solutions in Nigeria, and the Purpose to Impact framework.',
    imageKey: 'sustainable-future',
    imageCaption:
      'Fig. 4 — Purpose, people, practical action, and initiatives built to outlast their founders.',
    cinematicQuestion: 'What separates good intentions from lasting community change?',
    cinematicStatement: 'Purpose. People. Action. Impact.',
    narrationIntro:
      'Chapter Four. From Good Intentions to Real Impact: Building a Sustainable Future.',
    paragraphs: [
      {
        id: 's4-p1',
        text: 'Understanding yourself is important. Working well with others is essential. But leadership must eventually move beyond understanding into action.',
      },
      {
        id: 's4-p2',
        text: 'The third stage of Take The Lead 3.0, Leading for Results, challenged participants to make that transition. It focused on planning, execution, problem-solving, accountability and measurable impact.',
      },
      {
        id: 's4-p3',
        text: 'One important idea running through the experience was resourcefulness: making meaningful progress with what is available instead of waiting indefinitely for perfect conditions.',
      },
      {
        id: 's4-p4',
        text: "The stories of Wangari Maathai and William Kamkwamba offered useful illustrations. Maathai's environmental work in Kenya showed how community-based action can grow into wider social and environmental change. Kamkwamba's story demonstrated how curiosity, creativity and determination can help people work with limited resources to address practical problems.",
      },
      {
        id: 's4-p5',
        text: 'Their stories are different, but both challenge the belief that meaningful change must begin with enormous resources or influential positions.',
        embedAfter: 'leadership-stories',
      },
      {
        id: 's4-p6',
        text: 'The same thinking can be applied to problems closer to home. Take poor waste management in a neighbourhood, for example. Complaining about the problem may draw attention to it, but solving it requires a clearer approach. What exactly is happening? Who is affected? What resources are available? Who needs to be involved? What action is realistic? And how will anyone know whether the situation has improved?',
      },
      {
        id: 's4-p7',
        text: "A proposed community intervention around a waste hotspot, for instance, would need more than enthusiasm. It would require identifying the specific problem, seeking the necessary permission, assigning responsibilities, considering participants' safety and deciding how to measure progress.",
      },
      {
        id: 's4-p8',
        text: 'That is the difference between having good intentions and leading for results.',
      },
      {
        id: 's4-p9',
        text: 'It also reflects the wider purpose of the SDGs. Goal 11 is not achieved simply because people say they want better communities. Goal 12 requires more responsible consumption and production. Goal 13 calls for action on climate change. Goals 14 and 15 remind us that protecting the environment includes the oceans, forests, land and the living things that depend on them.',
      },
      {
        id: 's4-p10',
        text: 'Likewise, improving education under Goal 4 means more than encouraging people to attend school. It involves creating learning opportunities that are inclusive and useful. Goal 8 asks us to think about decent work and economic opportunities, while Goal 9 highlights the importance of infrastructure, industry and innovation. Goals 1, 2 and 3 bring attention to poverty, hunger and health; Goals 5 and 10 challenge discrimination and inequality; Goal 6 focuses on clean water and sanitation; and Goal 7 reminds us that access to reliable and affordable energy matters.',
      },
      {
        id: 's4-p11',
        text: 'Even Goals 16 and 17 have practical implications. Communities need fair systems, accountability, access to justice and institutions people can trust. They also need partnerships that bring together the knowledge, resources and commitment required to make progress.',
      },
      {
        id: 's4-p12',
        text: 'For Nigeria, these goals are not distant international conversations. They connect directly to the realities people experience: access to quality education, youth unemployment, food security, public health, electricity, environmental protection, gender inclusion and trust in institutions. The solutions will require different people and organisations working together, from community groups and schools to businesses, government institutions and young innovators.',
      },
      {
        id: 's4-p13',
        text: 'This is where young people have an important role to play. They can contribute ideas, build useful skills, question ineffective practices, create solutions and participate in decisions that affect their communities. Their contributions do not have to look identical. One person may use technology to improve access to information; another may organise a community initiative; someone else may support education, promote responsible consumption or help create opportunities for others.',
      },
      {
        id: 's4-p14',
        text: 'What matters is that action is connected to a real need and pursued responsibly.',
      },
      {
        id: 's4-p15',
        text: "The experience of Take The Lead 3.0 can be brought together through a simple framework developed around Team Diamond's identity: Purpose → People → Action → Impact.",
        embedAfter: 'purpose-to-impact',
      },
      {
        id: 's4-p16',
        text: 'Purpose asks why we are doing the work. People reminds us that leadership is built through trust, communication, service and collaboration. Action turns our intentions into decisions and practical work. Impact asks whether that work has made a meaningful difference and whether the progress can continue.',
      },
      {
        id: 's4-p17',
        text: 'This last question is especially important. Sustainable leadership is not about completing one impressive project and moving on. It is about developing people, sharing knowledge, creating opportunities and building systems that can continue to serve others.',
      },
      {
        id: 's4-p18',
        text: 'A leader should not be the only person who knows how something works. A good initiative should not collapse simply because its founder or coordinator leaves. Real impact includes helping others gain the confidence and ability to continue the work.',
      },
      {
        id: 's4-p19',
        text: 'That is what it means to move from leadership as a position to leadership as a responsibility.',
      },
      {
        id: 's4-p20',
        text: 'The SDGs give us a picture of the future we want. Leadership gives us a way to participate in building it. And programmes such as Take The Lead 3.0 remind us that the journey begins with the choices we make, the people we work with and the problems we are willing to address.',
      },
      {
        id: 's4-p21',
        text: 'We may not have the power to solve every challenge at once. We may not have all the funding, connections or answers. But we can start by paying attention, asking better questions, taking responsibility and working with others.',
      },
      {
        id: 's4-p22',
        text: 'Because the future is not built by people who simply wait for change.',
      },
      {
        id: 's4-p23',
        text: 'It is built by people who are willing to lead it.',
      },
      {
        id: 's4-p24',
        text: 'We do not just want to shine. We want our impact to last.',
        emphasisStatement: true,
        pullQuote: true,
      },
    ],
  },
];

function computeArticleStats(
  title: string,
  subtitle: string,
  sections: ArticleSection[]
): { wordCount: number; readingTimeMinutes: number } {
  const allText = [
    title,
    subtitle,
    ...sections.flatMap((sec) => [sec.title, ...sec.paragraphs.map((p) => p.text)]),
  ].join(' ');
  const wordCount = allText.trim().split(/\s+/).filter(Boolean).length;
  // Standard comfortable long-form editorial pace ~200 words per minute + pause for visual exploration
  const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 200));
  return { wordCount, readingTimeMinutes };
}

const leadershipStats = computeArticleStats(
  'Leadership in Motion: Turning the Sustainable Development Goals into Reality',
  'What happens when young people stop waiting for the perfect opportunity and begin taking responsibility for the world around them?',
  RAW_SECTIONS
);

export const KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    slug: 'leadership-in-motion-sdgs',
    publicationTag: 'Beyond the Classroom · Knowledge Hub',
    categoryLabel: 'Leadership & Sustainable Development Feature',
    title: 'Leadership in Motion: Turning the Sustainable Development Goals into Reality',
    subtitle:
      'What happens when young people stop waiting for the perfect opportunity and begin taking responsibility for the world around them?',
    editorialDescription:
      'An interactive editorial feature tracing the journey from personal self-awareness and team collaboration to practical SDG leadership across communities.',
    coverImageKey: 'cover-forest-campus',
    publishedLabel: 'Feature Edition · 4 Chapters',
    wordCount: leadershipStats.wordCount,
    readingTimeMinutes: leadershipStats.readingTimeMinutes,
    openingHookQuestion: 'No title. No budget. Now what?',
    closingStatement: 'We do not just want to shine. We want our impact to last.',
    sections: RAW_SECTIONS,
  },
];

export function getKnowledgeArticleBySlug(slug?: string): KnowledgeArticle {
  return (
    KNOWLEDGE_ARTICLES.find((a) => a.slug === slug) || KNOWLEDGE_ARTICLES[0]
  );
}

export interface FlatNarrationSegment {
  segmentId: string;
  sectionIndex: number;
  sectionId: string;
  sectionShortTitle: string;
  sectionTitle: string;
  text: string;
  isSectionHeading?: boolean;
}

export function flattenArticleSegments(article: KnowledgeArticle): FlatNarrationSegment[] {
  const list: FlatNarrationSegment[] = [
    {
      segmentId: 'lead-intro',
      sectionIndex: 0,
      sectionId: article.sections[0].id,
      sectionShortTitle: 'Introduction',
      sectionTitle: article.title,
      text: `${article.title}. ${article.subtitle}`,
      isSectionHeading: true,
    },
  ];

  article.sections.forEach((sec, sectionIndex) => {
    list.push({
      segmentId: `${sec.id}-heading`,
      sectionIndex,
      sectionId: sec.id,
      sectionShortTitle: sec.shortTitle,
      sectionTitle: sec.title,
      text: sec.narrationIntro,
      isSectionHeading: true,
    });

    for (const para of sec.paragraphs) {
      list.push({
        segmentId: para.id,
        sectionIndex,
        sectionId: sec.id,
        sectionShortTitle: sec.shortTitle,
        sectionTitle: sec.title,
        text: para.text,
      });
    }
  });

  return list;
}

export function getKnowledgeSegmentText(slug: string, segmentId: string): string | null {
  const article = KNOWLEDGE_ARTICLES.find((a) => a.slug === slug);
  if (!article) return null;
  const flat = flattenArticleSegments(article);
  const found = flat.find((seg) => seg.segmentId === segmentId);
  return found ? found.text : null;
}
