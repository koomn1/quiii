/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Question {
  id: string;
  type: 'mcq' | 'tf' | 'essay';
  text: string;
  options: string[]; // empty for True/False, or contains ["صح", "خطأ"]. empty for essay.
  correctIndex: number; // 0-indexed correct option (e.g., 0 for True, 1 for False, or 0-3 for MCQ). For essay, 0.
  correctAnswer?: string; // model correct answer for open-ended essay questions
  explanation?: string;
}

export interface Quiz {
  id: string;
  title: string;
  description: string;
  creatorId: string;
  creatorName: string;
  questions: Question[];
  createdAt: string;
  totalPlays: number;
  avgRating: number;
  ratingsCount: number;
  timeLimit?: number; // Optional countdown timer duration in seconds
}

export interface QuizCompletion {
  id: string;
  quizId: string;
  quizTitle: string;
  takerId: string;
  takerName: string;
  score: number; // number of correct answers
  totalQuestions: number;
  rating?: number; // 1-5 stars (optional)
  feedback?: string; // written review
  createdAt: string;
}

export interface UserStats {
  userId: string;
  name: string;
  photoURL?: string;
  isPremium?: boolean;
  planName?: string;
  renewalDate?: string;
  createdQuizzes: Quiz[];
  completions: QuizCompletion[];
  ratedQuestions?: QuestionRating[];
}

export interface QuestionRating {
  id: string; // userId_questionId
  userId: string;
  quizId: string;
  quizTitle: string;
  questionId: string;
  questionText: string;
  ratingValue: 'like' | 'dislike';
  createdAt: string;
}

export interface Promotion {
  id: string;
  discountPercent: number;
  endDate: string;
  applicablePlans: string[]; // e.g., ["silver", "gold", "diamond"]
  isActive: boolean;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountPercent: number;
  maxUses: number;
  usedCount: number;
  expiryDate: string;
  isActive: boolean;
  createdAt: string;
}

