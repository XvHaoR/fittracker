import { completeOnboarding } from '../profile';

export { completeOnboarding };

export function getOnboardingSteps() {
  return [
    { title: 'Welcome', description: "Let's set up your fitness journey" },
    { title: 'Basic Profile', description: 'Tell us about yourself' },
    { title: 'Body Data', description: 'Your current measurements' },
    { title: 'Goals', description: 'What do you want to achieve?' },
    { title: 'Schedule', description: 'Your availability and equipment' },
    { title: 'AI Setup', description: 'Configure your AI assistant' },
  ];
}

export const GOAL_OPTIONS = [
  { id: 'fat_loss', label: 'Fat Loss' },
  { id: 'muscle_gain', label: 'Muscle Gain' },
  { id: 'endurance', label: 'Endurance' },
  { id: 'maintenance', label: 'Maintenance' },
  { id: 'recomposition', label: 'Recomposition' },
];

export const EQUIPMENT_OPTIONS = [
  'None (Bodyweight only)',
  'Basic (Dumbbells)',
  'Full Gym',
  'Home Gym',
];

export const SEX_OPTIONS = ['Male', 'Female', 'Other'];

export const TRAINING_DAY_OPTIONS = [3, 4, 5, 6];
