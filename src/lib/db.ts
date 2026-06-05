/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  updateDoc, 
  deleteDoc,
  addDoc, 
  query, 
  where, 
  orderBy, 
  increment,
  limit
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from './firebase';
import { Quiz, QuizCompletion, UserStats, QuestionRating, Promotion, Coupon } from '../types';
import { getApiUrl } from './origin';

const QUIZZES_PATH = 'quizzes';
const COMPLETIONS_PATH = 'completions';
const USERS_PATH = 'users';

// Seed initial default quizzes if Firestore is clean
const SEED_QUIZZES: any[] = [
  {
    id: 'web-basics-demo',
    title: 'أساسيات تطوير واجهات الويب (HTML & CSS)',
    description: 'اختبار ممتع وتفاعلي لاختبار معلوماتك الأساسية في هيكلة وتصميم صفحات الإنترنت للمبتدئين.',
    creatorId: 'system-demo',
    creatorName: 'المكتبة التقنية العامة',
    questions: [
      {
        id: 'q1',
        type: 'mcq',
        text: 'ماذا يرمز الاختصار HTML؟',
        options: [
          'Hyper Text Markup Language',
          'Home Tool Markup Language',
          'Hyperlinks and Text Markup Language',
          'High Tech Modern Language'
        ],
        correctIndex: 0,
        explanation: 'HTML تعني لغة توصيف النصوص التشعبية وتشكّل العمود الفقري لبناء أي صفحة ويب.'
      },
      {
        id: 'q2',
        type: 'tf',
        text: 'تُسخدم الوسوم <h1> لعرض العنوان الرئيسي الأكبر حجماً في الصفحة.',
        options: ['صح', 'خطأ'],
        correctIndex: 0,
        explanation: 'الوسم h1 يمثل أدق وأهم عنوان في الصفحة (Heading 1) ويكون افتراضياً هو الأكبر حجماً.'
      },
      {
        id: 'q3',
        type: 'mcq',
        text: 'أي من الخصائص التالية تُستخدم لتغيير لون الخلفية في CSS؟',
        options: ['color', 'background-color', 'bgcolor', 'canvas-color'],
        correctIndex: 1,
        explanation: 'تُستعمل الخاصية background-color لتعديل خلفية عناصر HTML بينما color لتلوين النصوص.'
      },
      {
        id: 'q4',
        type: 'tf',
        text: 'ملفات جافاسكريبت الخارجية يتم تضمينها باستخدام الوسم <style>.',
        options: ['صح', 'خطأ'],
        correctIndex: 1,
        explanation: 'يُسخدم الوسم <script> لتضمين ملفات JavaScript الخارجية، بينما <style> مخصص للـ CSS الداخلي.'
      }
    ],
    createdAt: new Date().toISOString(),
    totalPlays: 32,
    avgRating: 4.8,
    ratingsCount: 6,
    timeLimit: 120 // 2 minutes
  },
  {
    id: 'ai-trends-demo',
    title: 'الذكاء الاصطناعي التوليدي ومستقبل التقنية',
    description: 'هل تتابع أحدث التطورات؟ اختبر معلوماتك حول نماذج الذكاء الاصطناعي التوليدي وكيفية عملها.',
    creatorId: 'system-demo',
    creatorName: 'قسم الابتكار الرقمي',
    questions: [
      {
        id: 'ai-q1',
        type: 'mcq',
        text: 'ماذا يرمز حرف G في اسم عائلة النماذج الشهيرة GPT؟',
        options: ['Generative (توليدي)', 'General (عام)', 'Global (عالمي)', 'Gradient (تدرجي)'],
        correctIndex: 0,
        explanation: 'يرمز الحرف إلى Generative (Generative Pre-trained Transformer) وهو ما يعبّر عن قدرة النموذج على توليد نصوص جديدة.'
      },
      {
        id: 'ai-q2',
        type: 'tf',
        text: 'نماذج الذكاء الاصطناعي الكبيرة (LLMs) تفهم الكلمات وتحللها بالكامل كبنية نصية واحدة فوراً بدون تحويلها إلى رموز رقمية (Tokens).',
        options: ['صح', 'خطأ'],
        correctIndex: 1,
        explanation: 'تقوم هذه النماذج دائماً بتقطيع النصوص إلى وحدات أصغر تسمى Tokens وتحويلها لأرقام متجهة (Embeddings) لاستيعاب العلاقات الرياضية بينها.'
      },
      {
        id: 'ai-q3',
        type: 'mcq',
        text: 'ما الاسم العلمي لمشكلة تخيل الذكاء الاصطناعي لمعلومات مغلوطة بشكل تبدو فيه صحيحة وثابتة؟',
        options: [
          'الهلوسة (Hallucination)',
          'التلاشي (Vanishing)',
          'التشبع (Saturation)',
          'النسيان الكارثي (Catastrophic Forgetting)'
        ],
        correctIndex: 0,
        explanation: 'الهلوسة أو Hallucination هي الظاهرة التي يكتب فيها النموذج معلومات واثقة وغير حقيقية من نسج ارتباطات عشوائية.'
      }
    ],
    createdAt: new Date().toISOString(),
    totalPlays: 19,
    avgRating: 4.6,
    ratingsCount: 5,
    timeLimit: 0 // no timer limit
  }
];

// Fetch all quizzes with automatic fallback to server API or initial seed on empty DB
export async function getQuizzes(): Promise<Quiz[]> {
  try {
    const querySnapshot = await getDocs(collection(db, QUIZZES_PATH));
    const quizzes: Quiz[] = [];
    querySnapshot.forEach((docSnap) => {
      quizzes.push(docSnap.data() as Quiz);
    });

    // If Firestore collection does not contain quizzes, we seed our standard demo questions automatically
    if (quizzes.length === 0) {
      console.log("Seeding initial interactive quizzes into Firestore database...");
      for (const q of SEED_QUIZZES) {
        await setDoc(doc(db, QUIZZES_PATH, q.id), q);
        quizzes.push(q);
      }
    }

    // Sort quizzes by createdAt descending
    return quizzes.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    console.error('Failed to query quizzes from Firestore, falling back to JSON', error);
    // If permission or network fails, try the Express local JSON storage as backup
    try {
      const res = await fetch(getApiUrl('/api/quizzes'));
      if (res.ok) {
        return await res.json();
      }
    } catch (_) {}
    return SEED_QUIZZES;
  }
}

// Fetch single quiz from Firestore
export async function getQuizById(id: string): Promise<Quiz | null> {
  if (!id) return null;
  try {
    const docSnap = await getDoc(doc(db, QUIZZES_PATH, id));
    if (docSnap.exists()) {
      return docSnap.data() as Quiz;
    }
    return null;
  } catch (error) {
    try {
      const res = await fetch(getApiUrl(`/api/quizzes/${id}`));
      if (res.ok) {
        return await res.json();
      }
    } catch (_) {}
    return SEED_QUIZZES.find(q => q.id === id) || null;
  }
}

// Save a new Quiz (Direct Firestore publishing & local backup)
export async function createQuiz(quiz: Omit<Quiz, 'id' | 'createdAt' | 'totalPlays' | 'avgRating' | 'ratingsCount'> & { id?: string; timeLimit?: number }): Promise<Quiz> {
  const finalId = quiz.id || 'quiz-' + Math.random().toString(36).substring(2, 11);
  // Robustly force creatorId to the active authenticated FirebaseAuth UID if present
  // to ensure matching firestore.rules validation perfectly under all sync conditions
  const creatorId = auth.currentUser?.uid || quiz.creatorId || '';
  const newQuiz: Quiz = {
    ...quiz,
    creatorId,
    id: finalId,
    createdAt: new Date().toISOString(),
    totalPlays: 0,
    avgRating: 0,
    ratingsCount: 0,
    timeLimit: quiz.timeLimit || 0
  };

  // Sync to local server backup
  try {
    await fetch(getApiUrl('/api/quizzes'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newQuiz)
    });
  } catch (err) {
    console.warn('Failed to back up quiz to local Express server:', err);
  }

  try {
    await setDoc(doc(db, QUIZZES_PATH, finalId), newQuiz);
    return newQuiz;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${QUIZZES_PATH}/${finalId}`);
    throw error;
  }
}

// Submit a quiz attempt and save completion details in Firestore
export async function submitQuizAttempt(
  quizId: string, 
  data: { 
    takerId: string; 
    takerName: string; 
    score: number; 
    rating?: number; 
    feedback?: string; 
  }
): Promise<QuizCompletion> {
  if (!quizId) {
    throw new Error('تعذر تسليم المحاولة: لم يتم توفير رقم الاختبار.');
  }
  const completionId = 'comp-' + Math.random().toString(36).substring(2, 11);
  const quiz = await getQuizById(quizId);
  const quizTitle = quiz ? quiz.title : 'اختبار مجهول';
  const totalQuestions = quiz ? quiz.questions.length : 0;

  const newCompletion: QuizCompletion = {
    id: completionId,
    quizId,
    quizTitle,
    takerId: data.takerId,
    takerName: data.takerName,
    score: data.score,
    totalQuestions,
    rating: data.rating,
    feedback: data.feedback || '',
    createdAt: new Date().toISOString()
  };

  try {
    // 1. Write the completion document
    await setDoc(doc(db, COMPLETIONS_PATH, completionId), newCompletion);

    // 2. Incremental updates to general Quiz total count and optional stars average
    const quizDocRef = doc(db, QUIZZES_PATH, quizId);
    const updateData: any = {
      totalPlays: increment(1)
    };

    if (quiz && typeof data.rating === 'number' && data.rating >= 1 && data.rating <= 5) {
      const oldCount = quiz.ratingsCount || 0;
      const oldAvg = quiz.avgRating || 0;
      const newCount = oldCount + 1;
      const newAvg = parseFloat(((oldAvg * oldCount + data.rating) / newCount).toFixed(1));
      
      updateData.ratingsCount = increment(1);
      updateData.avgRating = newAvg;
    }

    await updateDoc(quizDocRef, updateData);
    return newCompletion;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${COMPLETIONS_PATH}/${completionId}`);
    throw error;
  }
}

// Get user profile containing created quizzes & completion histories from Firestore
export async function getUserProfileStats(userId: string): Promise<UserStats> {
  if (!userId) {
    return {
      userId: '',
      name: 'طالب متميز',
      createdQuizzes: [],
      completions: []
    };
  }
  try {
    // Fetch user name
    let resolvedName = 'طالب ممتاز';
    let isPremium = false;
    let planName = '';
    let renewalDate = '';
    let photoURL = '';
    const userDocRef = doc(db, USERS_PATH, userId);
    const userDocSnap = await getDoc(userDocRef);
    if (userDocSnap.exists()) {
      const uData = userDocSnap.data();
      resolvedName = uData.name;
      isPremium = !!uData.isPremium;
      photoURL = uData.photoURL || '';
      planName = uData.planName || (isPremium ? 'الباقة الذهبية (الأكثر طلباً للمعلّمين)' : '');
      
      if (isPremium && !uData.renewalDate) {
        const defaultRenewal = new Date();
        defaultRenewal.setDate(defaultRenewal.getDate() + 30);
        const y = defaultRenewal.getFullYear();
        const m = defaultRenewal.getMonth() + 1;
        const d = defaultRenewal.getDate();
        renewalDate = `${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`;
      } else {
        renewalDate = uData.renewalDate || '';
      }
    }

    // Fetch creations in Firestore
    const quizzesSnapshot = await getDocs(collection(db, QUIZZES_PATH));
    const createdQuizzes: Quiz[] = [];
    quizzesSnapshot.forEach((docSnap) => {
      const data = docSnap.data() as Quiz;
      if (data.creatorId === userId) {
        createdQuizzes.push(data);
      }
    });

    // Fetch completions in Firestore
    const completionsSnapshot = await getDocs(collection(db, COMPLETIONS_PATH));
    const completions: QuizCompletion[] = [];
    completionsSnapshot.forEach((docSnap) => {
      const data = docSnap.data() as QuizCompletion;
      if (data.takerId === userId) {
        completions.push(data);
      }
    });

    // Fetch rated questions
    const ratedQuestions = await getUserRatedQuestions(userId);

    return {
      userId,
      name: resolvedName,
      photoURL,
      isPremium,
      planName,
      renewalDate,
      createdQuizzes,
      completions: completions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      ratedQuestions
    };
  } catch (error) {
    console.error('Failed to retrieve user stats from Firestore, resorting to Express REST API', error);
    try {
      const res = await fetch(getApiUrl(`/api/profiles/${userId}`));
      if (res.ok) {
        return await res.json();
      }
    } catch (_) {}
    let localRated: any[] = [];
    try {
      const localRatings = JSON.parse(localStorage.getItem('quiz_local_question_ratings') || '[]');
      localRated = localRatings.filter((r: any) => r.userId === userId);
    } catch (_) {}
    return {
      userId,
      name: 'طالب متميز',
      createdQuizzes: [],
      completions: [],
      ratedQuestions: localRated
    };
  }
}

// Save or Update User Profile document
export async function saveUserProfile(userId: string, name: string, photoURL?: string, email?: string): Promise<void> {
  if (!userId) return;
  try {
    const userDocRef = doc(db, USERS_PATH, userId);
    
    // Check if user already exists to protect their custom photoURL from being wiped or replaced by default Google photo URL
    const existingDoc = await getDoc(userDocRef);
    const payload: any = {
      uid: userId,
      name: name,
      updatedAt: new Date().toISOString()
    };
    
    if (existingDoc.exists()) {
      const data = existingDoc.data();
      // If there is an existing photoURL in Firestore, and the incoming one is the Google default,
      // preserve the custom one. If a custom base64 or other photo is sent, update it.
      if (data.photoURL && photoURL && photoURL !== data.photoURL && photoURL.startsWith('https://lh3.googleusercontent.com')) {
        payload.photoURL = data.photoURL;
      } else if (photoURL !== undefined) {
        payload.photoURL = photoURL;
      }
      
      if (email !== undefined) {
        payload.email = email;
      }
    } else {
      payload.photoURL = photoURL || null;
      payload.email = email || null;
      payload.createdAt = new Date().toISOString();
    }
    
    await setDoc(userDocRef, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${USERS_PATH}/${userId}`);
  }
}

// Delete quiz from Firestore & Express backend storage
export async function deleteQuiz(quizId: string): Promise<void> {
  if (!quizId) return;
  try {
    const res = await fetch(getApiUrl(`/api/quizzes/${quizId}`), {
      method: 'DELETE'
    });
    if (!res.ok) {
      console.warn('Failed to delete fallback quiz from local server');
    }
  } catch (err) {
    console.warn('Failed to delete fallback quiz from local server:', err);
  }

  try {
    await deleteDoc(doc(db, QUIZZES_PATH, quizId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${QUIZZES_PATH}/${quizId}`);
    throw error;
  }
}

// Update quiz in Firestore & Express backend storage
export async function updateQuiz(quizId: string, updatedQuiz: Partial<Quiz>): Promise<void> {
  if (!quizId) return;
  try {
    await fetch(getApiUrl(`/api/quizzes/${quizId}`), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedQuiz)
    });
  } catch (err) {
    console.warn('Failed to update quiz in local server fallback:', err);
  }

  try {
    await setDoc(doc(db, QUIZZES_PATH, quizId), updatedQuiz, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${QUIZZES_PATH}/${quizId}`);
  }
}

// Create/Submit subscription activation request
export async function createPremiumRequest(requestId: string, reqData: any): Promise<void> {
  try {
    await setDoc(doc(db, 'premium_requests', requestId), reqData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `premium_requests/${requestId}`);
  }
}

// Fetch all premium requests (Super Admin board)
export async function getPremiumRequests(): Promise<any[]> {
  try {
    const qSnapshot = await getDocs(collection(db, 'premium_requests'));
    const requests: any[] = [];
    qSnapshot.forEach((docSnap) => {
      requests.push(docSnap.data());
    });
    return requests.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'premium_requests');
    return [];
  }
}

// Admin update premium request (Approve/Reject)
export async function updatePremiumRequest(requestId: string, status: 'approved' | 'rejected', userId: string, rejectReason?: string): Promise<void> {
  try {
    // 1. Update request block status
    const reqDocRef = doc(db, 'premium_requests', requestId);
    await updateDoc(reqDocRef, {
      status,
      rejectReason: rejectReason || '',
      updatedAt: new Date().toISOString()
    });

    // 2. Synchronize premium state in User document if Approved
    if (status === 'approved') {
      const userDocRef = doc(db, USERS_PATH, userId);
      const reqSnap = await getDoc(reqDocRef);
      let planName = 'الباقة الذهبية (الأكثر طلباً للمعلّمين)';
      let promoCodeUsed = '';
      if (reqSnap.exists()) {
        const rData = reqSnap.data();
        planName = rData.planName || 'الباقة الذهبية (الأكثر طلباً للمعلّمين)';
        promoCodeUsed = rData.promoCodeUsed || '';
      }
      
      const defaultRenewal = new Date();
      defaultRenewal.setDate(defaultRenewal.getDate() + 30);
      const y = defaultRenewal.getFullYear();
      const m = defaultRenewal.getMonth() + 1;
      const d = defaultRenewal.getDate();
      const formattedDate = `${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`;

      await setDoc(userDocRef, {
        isPremium: true,
        planName,
        renewalDate: formattedDate
      }, { merge: true });

      // If a coupon code was used, safely increment its usedCount
      if (promoCodeUsed) {
        const couponId = promoCodeUsed.trim().toUpperCase();
        const couponRef = doc(db, 'coupon_codes', couponId);
        const couponSnap = await getDoc(couponRef);
        if (couponSnap.exists()) {
          await updateDoc(couponRef, {
            usedCount: increment(1)
          });
        }
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `premium_requests/${requestId}`);
  }
}

// Fetch single user document to verify active premium
export async function checkUserPremiumStatus(userId: string): Promise<boolean> {
  if (!userId) return false;
  try {
    const docSnap = await getDoc(doc(db, USERS_PATH, userId));
    if (docSnap.exists()) {
      return !!docSnap.data().isPremium;
    }
    return false;
  } catch (error) {
    return false;
  }
}

// Save a question rating (thumbs_up/thumbs_down) in Firestore & local fallback
export async function rateQuestion(
  userId: string,
  quizId: string,
  quizTitle: string,
  questionId: string,
  questionText: string,
  ratingValue: 'like' | 'dislike'
): Promise<void> {
  if (!userId) return;
  const ratingId = `${userId}_${questionId}`;
  const payload: QuestionRating = {
    id: ratingId,
    userId,
    quizId,
    quizTitle,
    questionId,
    questionText,
    ratingValue,
    createdAt: new Date().toISOString()
  };

  try {
    // Save to Firestore 'question_ratings' collection
    await setDoc(doc(db, 'question_ratings', ratingId), payload, { merge: true });
  } catch (error) {
    console.warn('Failed to save question rating to Firestore, falling back to local:', error);
  }

  // Also store in LocalStorage for offline resilience & immediate UI response
  try {
    const localRatings = JSON.parse(localStorage.getItem('quiz_local_question_ratings') || '[]');
    const filtered = localRatings.filter((r: any) => r.id !== ratingId);
    filtered.push(payload);
    localStorage.setItem('quiz_local_question_ratings', JSON.stringify(filtered));
  } catch (e) {
    console.warn('Failed to save question rating locally:', e);
  }
}

// Fetch all rated questions for a user
export async function getUserRatedQuestions(userId: string): Promise<QuestionRating[]> {
  if (!userId) return [];
  try {
    // Query Firestore collection
    const qSnapshot = await getDocs(
      query(collection(db, 'question_ratings'), where('userId', '==', userId))
    );
    const ratings: QuestionRating[] = [];
    qSnapshot.forEach((docSnap) => {
      ratings.push(docSnap.data() as QuestionRating);
    });

    // If Firestore succeeds, save/update local storage to keep sync
    if (ratings.length > 0) {
      try {
        const localRatings = JSON.parse(localStorage.getItem('quiz_local_question_ratings') || '[]');
        // merge/update
        const otherUsersRatings = localRatings.filter((r: any) => r.userId !== userId);
        const merged = [...otherUsersRatings, ...ratings];
        localStorage.setItem('quiz_local_question_ratings', JSON.stringify(merged));
      } catch (_) {}
    }

    return ratings.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    console.warn('Failed to query question ratings from Firestore, falling back to localStorage cache:', error);
    try {
      const localRatings = JSON.parse(localStorage.getItem('quiz_local_question_ratings') || '[]');
      const userRatings = localRatings.filter((r: any) => r.userId === userId);
      return userRatings.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (_) {}
    return [];
  }
}

// Fetch all promotions
export async function getPromotions(): Promise<Promotion[]> {
  try {
    const qSnapshot = await getDocs(collection(db, 'promotions'));
    const promos: Promotion[] = [];
    qSnapshot.forEach((docSnap) => {
      promos.push(docSnap.data() as Promotion);
    });
    // Save to local storage for caching
    try {
      localStorage.setItem('quiz_cached_promotions', JSON.stringify(promos));
    } catch (_) {}
    return promos;
  } catch (error) {
    console.warn('Failed to query promotions from Firestore, falling back to local storage cache:', error);
    try {
      return JSON.parse(localStorage.getItem('quiz_cached_promotions') || '[]');
    } catch (_) {}
    return [];
  }
}

// Save/Update promotion
export async function savePromotion(promo: Promotion): Promise<void> {
  try {
    await setDoc(doc(db, 'promotions', promo.id), promo);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `promotions/${promo.id}`);
  }
  
  // Update local storage
  try {
    const local = JSON.parse(localStorage.getItem('quiz_cached_promotions') || '[]');
    const filtered = local.filter((p: any) => p.id !== promo.id);
    filtered.push(promo);
    localStorage.setItem('quiz_cached_promotions', JSON.stringify(filtered));
  } catch (_) {}
}

// Delete promotion
export async function deletePromotion(promoId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'promotions', promoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `promotions/${promoId}`);
  }

  // Update local storage
  try {
    const local = JSON.parse(localStorage.getItem('quiz_cached_promotions') || '[]');
    const filtered = local.filter((p: any) => p.id !== promoId);
    localStorage.setItem('quiz_cached_promotions', JSON.stringify(filtered));
  } catch (_) {}
}

// Fetch all Coupons
export async function getCoupons(): Promise<Coupon[]> {
  try {
    const qSnapshot = await getDocs(collection(db, 'coupon_codes'));
    const coupons: Coupon[] = [];
    qSnapshot.forEach((docSnap) => {
      coupons.push(docSnap.data() as Coupon);
    });
    return coupons.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    console.warn('Failed to query coupons from Firestore', error);
    return [];
  }
}

// Retrieve single coupon by its exact/case-insensitive code ID
export async function getCouponByCode(code: string): Promise<Coupon | null> {
  if (!code) return null;
  const couponId = code.trim().toUpperCase();
  try {
    const snap = await getDoc(doc(db, 'coupon_codes', couponId));
    if (snap.exists()) {
      return snap.data() as Coupon;
    }
    return null;
  } catch (error) {
    console.warn('Failed to query coupon by code ID', error);
    return null;
  }
}

// Save/Update Coupon
export async function saveCoupon(coupon: Coupon): Promise<void> {
  try {
    const couponId = coupon.code.trim().toUpperCase();
    await setDoc(doc(db, 'coupon_codes', couponId), {
      ...coupon,
      id: couponId,
      code: couponId
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `coupon_codes/${coupon.id}`);
  }
}

// Delete Coupon
export async function deleteCoupon(couponId: string): Promise<void> {
  const normId = couponId.trim().toUpperCase();
  try {
    await deleteDoc(doc(db, 'coupon_codes', normId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `coupon_codes/${normId}`);
  }
}

// Fetch the best score for a specific quiz
export async function getBestScoreByQuizId(quizId: string): Promise<number> {
  try {
    const qSnapshot = await getDocs(
      query(collection(db, COMPLETIONS_PATH), where('quizId', '==', quizId), orderBy('score', 'desc'), limit(1))
    );
    if (!qSnapshot.empty) {
      return qSnapshot.docs[0].data().score;
    }
  } catch (error) {
    console.warn('Failed to query best score:', error);
  }
  return 0;
}

// Fetch all completions for quiz
export async function getCompletionsByQuizId(quizId: string): Promise<QuizCompletion[]> {
  try {
    const qSnapshot = await getDocs(
      query(collection(db, COMPLETIONS_PATH), where('quizId', '==', quizId))
    );
    const completions: QuizCompletion[] = [];
    qSnapshot.forEach((docSnap) => {
      completions.push(docSnap.data() as QuizCompletion);
    });
    return completions;
  } catch (error) {
    console.warn('Failed to query completions:', error);
    return [];
  }
}

// Fetch the most recent completions to show real actions
export async function getRecentCompletions(limitCount = 10): Promise<QuizCompletion[]> {
  try {
    const qSnapshot = await getDocs(
      query(collection(db, COMPLETIONS_PATH), orderBy('createdAt', 'desc'), limit(limitCount))
    );
    const completions: QuizCompletion[] = [];
    qSnapshot.forEach((docSnap) => {
      completions.push(docSnap.data() as QuizCompletion);
    });
    return completions;
  } catch (error) {
    console.warn('Failed to query recent completions:', error);
    return [];
  }
}


