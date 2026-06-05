/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Quiz, Question, QuizCompletion } from '../types';
import { CheckCircle2, XCircle, ArrowLeft, ArrowRight, Star, RefreshCw, FileText, Share2, Award, Printer, Heart, Download, Clock, ThumbsUp, ThumbsDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { getQuizById, submitQuizAttempt, rateQuestion, getBestScoreByQuizId } from '../lib/db';
import { pushNotificationsManager } from '../lib/pushNotifications';
import confetti from 'canvas-confetti';
import { playNotificationSound } from '../lib/sound';

import { translations } from '../lib/i18n';

function replaceOklchColors(value: string): string {
  if (typeof value !== 'string' || !value.includes('oklch')) {
    return value;
  }
  
  const oklchGlobalRegex = /oklch\(\s*([\d.]+)(\%?)(?:\s+|\s*,\s*)([\d.]+)(?:\s+|\s*,\s*)([\d.]+)(?:\s*[\/,\s]\s*([\d.]+)(\%?))?\s*\)/gi;
  
  return value.replace(oklchGlobalRegex, (match, p1, p2, p3, p4, p5, p6) => {
    let L = parseFloat(p1);
    if (p2 === '%') L /= 100;
    const C = parseFloat(p3);
    const H = parseFloat(p4);
    
    let alpha: number | undefined;
    if (p5) {
      alpha = parseFloat(p5);
      if (p6 === '%') alpha /= 100;
    }

    const hRad = (H * Math.PI) / 180;
    const a = C * Math.cos(hRad);
    const b = C * Math.sin(hRad);

    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

    const l = Math.max(0, l_ * l_ * l_);
    const m = Math.max(0, m_ * m_ * m_);
    const s = Math.max(0, s_ * s_ * s_);

    let rL = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
    let gL = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
    let bL = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

    const f = (c: number) => {
      if (c <= 0.0031308) return 12.92 * c;
      return 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
    };

    const r = Math.max(0, Math.min(255, Math.round(f(rL) * 255)));
    const g = Math.max(0, Math.min(255, Math.round(f(gL) * 255)));
    const b_ = Math.max(0, Math.min(255, Math.round(f(bL) * 255)));

    if (alpha !== undefined) {
      return `rgba(${r}, ${g}, ${b_}, ${alpha})`;
    }
    return `rgb(${r}, ${g}, ${b_})`;
  });
}

interface QuizResolverProps {
  quizId: string;
  userId: string;
  userName: string;
  onGoHome: () => void;
  onShareQuiz?: (quizId: string, quizTitle: string, quizDescription?: string) => void;
  lang?: 'ar' | 'en';
}

export default function QuizResolver({
  quizId,
  userId,
  userName,
  onGoHome,
  onShareQuiz,
  lang = 'ar'
}: QuizResolverProps) {
  const t = translations[lang];
  const isAr = lang === 'ar';
  const [quiz, setQuiz] = React.useState<Quiz | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Solving states
  const [currentIdx, setCurrentIdx] = React.useState(0);
  const [selectedIdx, setSelectedIdx] = React.useState<number | null>(null);
  const [isAnswersFrozen, setIsAnswersFrozen] = React.useState(false);
  const [userAnswers, setUserAnswers] = React.useState<number[]>([]);
  const [essayAnswers, setEssayAnswers] = React.useState<string[]>([]);
  const [essayAnswerText, setEssayAnswerText] = React.useState('');
  const [essayAssessed, setEssayAssessed] = React.useState<boolean | null>(null);
  const [essayAssessments, setEssayAssessments] = React.useState<Record<number, boolean>>({});
  const [score, setScore] = React.useState(0);
  const [isQuizCompleted, setIsQuizCompleted] = React.useState(false);
  const [hasShaken, setHasShaken] = React.useState(false);

  // Timer states
  const [timeLeft, setTimeLeft] = React.useState<number>(0);
  const [isTimeOut, setIsTimeOut] = React.useState(false);

  // Review states
  const [isGeneratingPdf, setIsGeneratingPdf] = React.useState(false);
  const [takerName, setTakerName] = React.useState(userName || '');
  const [rating, setRating] = React.useState<number>(5);
  const [feedback, setFeedback] = React.useState('');
  const [isSubmittingReview, setIsSubmittingReview] = React.useState(false);
  const [isReviewSubmitted, setIsReviewSubmitted] = React.useState(false);

  // Question ratings states
  const [questionRatings, setQuestionRatings] = React.useState<Record<string, 'like' | 'dislike'>>({});

  // Sync question ratings local state
  React.useEffect(() => {
    const activeUserId = userId || 'user-guest';
    try {
      const localRatings = JSON.parse(localStorage.getItem('quiz_local_question_ratings') || '[]');
      const ratingMap: Record<string, 'like' | 'dislike'> = {};
      localRatings.forEach((r: any) => {
        if (r.userId === activeUserId) {
          ratingMap[r.questionId] = r.ratingValue;
        }
      });
      setQuestionRatings(ratingMap);
    } catch (_) {}
  }, [userId]);

  const handleRateQuestion = async (qId: string, qText: string, rVal: 'like' | 'dislike') => {
    const activeUserId = userId || 'user-guest';
    const newRatings = { ...questionRatings, [qId]: rVal };
    setQuestionRatings(newRatings);
    
    if (quiz) {
      await rateQuestion(activeUserId, quiz.id, quiz.title, qId, qText, rVal);
    }
  };

  // Play premium success sound when quiz finishes
  React.useEffect(() => {
    if (isQuizCompleted) {
      playNotificationSound('success');
    }
  }, [isQuizCompleted]);

  // Fetch single Quiz on load with localStorage restore capability
  React.useEffect(() => {
    let isActive = true;
    async function loadQuiz() {
      setIsLoading(true);
      setError(null);
      try {
        const data = await getQuizById(quizId);
        if (!data) {
          throw new Error('لم يتم العثور على هذا الاختبار!');
        }
        if (isActive) {
          setQuiz(data);
          
          let resolvedTimeLeft = data.timeLimit && data.timeLimit > 0 ? data.timeLimit : 0;
          let resolvedEssayAnswers = new Array(data.questions.length).fill('');
          
          // Attempt to restore saved progress session representation from localStorage
          try {
            const saved = localStorage.getItem(`quiz_session_${quizId}`);
            if (saved) {
              const parsed = JSON.parse(saved);
              if (parsed) {
                if (typeof parsed.currentIdx === 'number') setCurrentIdx(parsed.currentIdx);
                if (Array.isArray(parsed.userAnswers)) setUserAnswers(parsed.userAnswers);
                if (Array.isArray(parsed.essayAnswers)) resolvedEssayAnswers = parsed.essayAnswers;
                if (typeof parsed.score === 'number') setScore(parsed.score);
                if (typeof parsed.isQuizCompleted === 'boolean') setIsQuizCompleted(parsed.isQuizCompleted);
                if (typeof parsed.isAnswersFrozen === 'boolean') setIsAnswersFrozen(parsed.isAnswersFrozen);
                if (parsed.selectedIdx !== undefined) setSelectedIdx(parsed.selectedIdx);
                if (typeof parsed.essayAnswerText === 'string') setEssayAnswerText(parsed.essayAnswerText);
                if (parsed.essayAssessed !== undefined) setEssayAssessed(parsed.essayAssessed);
                if (parsed.essayAssessments !== undefined) setEssayAssessments(parsed.essayAssessments);
                if (typeof parsed.timeLeft === 'number') resolvedTimeLeft = parsed.timeLeft;
              }
            }
          } catch (e) {
            console.warn('Failed to restore quiz session from localStorage:', e);
          }
          
          setTimeLeft(resolvedTimeLeft);
          setEssayAnswers(resolvedEssayAnswers);
        }
      } catch (err: any) {
        if (isActive) {
          setError(err.message || 'عذراً، تعذر الوصول لمحتوى هذا الرابط.');
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }
    loadQuiz();
    return () => {
      isActive = false;
    };
  }, [quizId]);

  // Active countdown timer loop triggering automated submission on expiry
  React.useEffect(() => {
    if (isQuizCompleted || !quiz || !quiz.timeLimit || timeLeft <= 0) {
      if (quiz && quiz.timeLimit && timeLeft === 0 && !isQuizCompleted) {
        setIsTimeOut(true);
        setIsQuizCompleted(true);
      }
      return;
    }

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setIsTimeOut(true);
          setIsQuizCompleted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [timeLeft, isQuizCompleted, quiz]);

  // Automatic saving state changes to localStorage
  React.useEffect(() => {
    if (!quiz) return;
    try {
      const stateToSave = {
        currentIdx,
        userAnswers,
        essayAnswers,
        essayAnswerText,
        essayAssessed,
        essayAssessments,
        score,
        isQuizCompleted,
        isAnswersFrozen,
        selectedIdx,
        timeLeft
      };
      localStorage.setItem(`quiz_session_${quizId}`, JSON.stringify(stateToSave));
    } catch (e) {
      console.warn('Failed to save quiz state to localStorage:', e);
    }
  }, [quiz, currentIdx, userAnswers, essayAnswers, essayAnswerText, essayAssessed, essayAssessments, score, isQuizCompleted, isAnswersFrozen, selectedIdx, timeLeft, quizId]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4 max-w-xl mx-auto">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-slate-500 dark:text-slate-400 font-medium animate-pulse">جاري سحب مفردات وأسئلة الاختبار التفاعلي...</p>
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-800 rounded-3xl p-10 text-center max-w-xl mx-auto space-y-5 shadow-xs">
        <XCircle className="w-12 h-12 mx-auto text-red-500" />
        <h3 className="font-display font-black text-xl text-slate-800 dark:text-slate-100">رابط غير متوفر</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
          {error || 'عذراً، يبدو أن الاختبار المطلوب قد تم تعديله أو حذفه مسبقاً من قبل الناشر.'}
        </p>
        <button
          onClick={onGoHome}
          className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white font-semibold text-xs transition-colors cursor-pointer"
        >
          العودة للرئيسية
        </button>
      </div>
    );
  }

  const currentQuestion = quiz.questions[currentIdx];
  const progressPercent = Math.round(((currentIdx) / quiz.questions.length) * 100);

  // Option submission check
  const handleSelectOption = (idx: number) => {
    if (isAnswersFrozen) return;
    setSelectedIdx(idx);
    setIsAnswersFrozen(true);

    const isCorrect = idx === currentQuestion.correctIndex;
    if (isCorrect) {
      setScore(prev => prev + 1);
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.8 },
        colors: ['#4F46E5', '#10B981', '#3B82F6', '#8B5CF6', '#F59E0B']
      });
    } else {
      setHasShaken(true);
      setTimeout(() => setHasShaken(false), 500);
    }

    const nextAnswers = [...userAnswers];
    nextAnswers[currentIdx] = idx;
    setUserAnswers(nextAnswers);
  };

  // Next question navigation
  const handleNextQuestion = () => {
    setSelectedIdx(null);
    setIsAnswersFrozen(false);
    setEssayAnswerText('');
    setEssayAssessed(null);

    if (currentIdx + 1 < quiz.questions.length) {
      setCurrentIdx(currentIdx + 1);
    } else {
      setIsQuizCompleted(true);
    }
  };

  // Submit final scores & reviews to Firestore
  const handleSaveResult = async () => {
    if (!takerName.trim()) {
      alert('فضلاً قم بإدراج اسمك أولاً قبل حفظ النتيجة.');
      return;
    }
    setIsSubmittingReview(true);

    try {
      const previousBestScore = await getBestScoreByQuizId(quizId);
      
      await submitQuizAttempt(quizId, {
        takerId: userId,
        takerName: takerName.trim(),
        score,
        rating,
        feedback: feedback.trim()
      });

      if (previousBestScore > 0 && score > previousBestScore) {
        const body = lang === 'ar' 
          ? `تهانينا! الطالب «${takerName.trim()}» حطم الرقم القياسي السابق وسجل ${score} في اختبار «${quiz.title}»!`
          : `Congratulations! Player «${takerName.trim()}» just shattered the previous high score with ${score} points on the quiz «${quiz.title}»!`;
        pushNotificationsManager.dispatchRecordBroken(quizId, quiz.title, takerName.trim(), score, body);
      }

      setIsReviewSubmitted(true);
    } catch (e) {
      console.error(e);
      alert('عذراً، فشل تسجيل التقييم في الفايربيز داتابيز.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // Retake test setup
  const handleRetake = () => {
    setCurrentIdx(0);
    setSelectedIdx(null);
    setIsAnswersFrozen(false);
    setUserAnswers([]);
    setScore(0);
    setIsQuizCompleted(false);
    setIsReviewSubmitted(false);
    setFeedback('');
    setRating(5);
    setIsTimeOut(false);
    setEssayAnswers(new Array(quiz ? quiz.questions.length : 0).fill(''));
    setEssayAnswerText('');
    setEssayAssessed(null);
    setEssayAssessments({});
    if (quiz && quiz.timeLimit) {
      setTimeLeft(quiz.timeLimit);
    }
    try {
      localStorage.removeItem(`quiz_session_${quizId}`);
    } catch (_) {}
  };

  // Print friendly / Export PDF trigger
  const handlePrintQuiz = () => {
    window.print();
  };

  // PDF dynamic generate & export using html2canvas & jsPDF
  const handleExportPDF = async () => {
    setIsGeneratingPdf(true);
    try {
      const element = document.getElementById('quiz-pdf-export-content');
      if (!element) {
        throw new Error('لم يتم العثور على محتوى التوصيف للشهادة.');
      }

      const { default: html2canvas } = await import('html2canvas');
      const { jsPDF } = await import('jspdf');

      const canvas = await html2canvas(element, {
        scale: 2, // Retain crystal clear rendering
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        onclone: (clonedDoc) => {
          const win = clonedDoc.defaultView;
          if (win) {
            const originalGetComputedStyle = win.getComputedStyle;
            win.getComputedStyle = function (el, pseudoElt) {
              const style = originalGetComputedStyle(el, pseudoElt);
              return new Proxy(style, {
                get(target, prop) {
                  if (prop === 'getPropertyValue') {
                    return function (propertyName: string) {
                      const val = target.getPropertyValue(propertyName);
                      if (typeof val === 'string' && val.includes('oklch')) {
                        return replaceOklchColors(val);
                      }
                      return val;
                    };
                  }
                  const value = target[prop as any];
                  if (typeof value === 'string' && value.includes('oklch')) {
                    return replaceOklchColors(value);
                  }
                  const valFunc = value as any;
                  if (typeof valFunc === 'function') {
                    return valFunc.bind(target);
                  }
                  return value;
                }
              });
            };
          }
        }
      });

      const imgData = canvas.toDataURL('image/png');
      
      // Calculate aspect ratio for A4
      const imgWidth = 595.28; // A4 size width in pt (approx. 210mm)
      const pageHeight = 841.89; // A4 size height in pt (approx. 297mm)
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      let heightLeft = imgHeight;
      const pdf = new jsPDF('p', 'pt', 'a4');
      let position = 0;

      // Add first page
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      // Add extra pages if report is taller than A4 page height
      while (heightLeft > 0) {
        position = -(imgHeight - heightLeft);
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      const cleanTitle = quiz.title.replace(/[\s\W]+/g, '_');
      pdf.save(`تقرير_${cleanTitle}_${takerName.trim() || 'طالب'}.pdf`);
    } catch (err) {
      console.error('Error generating PDF:', err);
      alert('حدث خطأ أثناء رصد الصورة وتحويل الملف لـ PDF. يرجى المحاولة مرة أخرى.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-16 animate-fade-in print:bg-white print:p-0">
      
      {/* Return Page Header */}
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 print:hidden">
        <button
          onClick={onGoHome}
          className="flex items-center gap-1 text-xs text-slate-500 hover:text-primary dark:text-slate-400 dark:hover:text-primary/90 font-bold"
        >
          <ArrowRight className="w-4 h-4" />
          <span>الخروج للرئيسية</span>
        </button>

        <span className="text-[11px] font-medium text-slate-400 bg-slate-50 dark:bg-slate-800 px-3 py-1 rounded-md">
          الناشر: {quiz.creatorName}
        </span>
      </div>

      {/* Solving Phase layout */}
      {!isQuizCompleted ? (
        <div className="space-y-6">
          
          {/* Progress Details row */}
          <div className="space-y-2 print:hidden">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-bold text-primary">السؤال {currentIdx + 1} من {quiz.questions.length}</span>
              <span className="font-mono">{progressPercent}% مكتمل</span>
            </div>
            
            {/* Smooth linear progress bar */}
            <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                className="h-full bg-linear-to-l from-gradient-from to-gradient-to rounded-full"
                transition={{ duration: 0.3 }}
              />
            </div>
          </div>

          {/* CSS Animation injection for active answer interaction effects */}
          <style>{`
            @keyframes shake-panel {
              0%, 100% { transform: translateX(0); }
              15%, 45%, 75% { transform: translateX(-8px); }
              30%, 60%, 90% { transform: translateX(8px); }
            }
            .shake-question {
              animation: shake-panel 0.45s ease-in-out;
              border-color: #EF4444 !important;
              box-shadow: 0 0 20px rgba(239, 68, 68, 0.2) !important;
            }
          `}</style>

          {/* Active Question Panel with Aurora Borealis ambient shifts */}
          <div className={`p-4 sm:p-8 md:p-10 rounded-3xl border shadow-md space-y-8 transition-all duration-750 ${
            hasShaken ? 'shake-question' : ''
          } ${
            isAnswersFrozen 
              ? (selectedIdx === currentQuestion.correctIndex 
                  ? 'aurora-glimmer-answered border-emerald-300/40 dark:border-emerald-900/40 bg-emerald-500/[0.02]' 
                  : 'border-red-200/50 dark:border-red-950/30 bg-red-500/[0.02]')
              : 'aurora-glimmer-waiting border-slate-200 dark:border-slate-800'
          }`}>
            {/* Live Countdowns or Aurora State Headers */}
            <div className="flex items-center justify-between border-b border-dashed border-slate-200 dark:border-slate-700/80 pb-4">
              <div className="flex items-center gap-2">
                {quiz.timeLimit ? (
                  <>
                    <div className={`p-2 rounded-full ${timeLeft <= 15 ? 'bg-amber-100 text-amber-600 animate-pulse' : 'bg-primary-light text-primary'}`}>
                      <Clock className="w-4 h-4 ml-0 mr-0" />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold leading-none">الوقت المتبقي للأجابة:</span>
                      <span className={`font-mono text-sm font-extrabold ${timeLeft <= 15 ? 'text-red-500 animate-pulse' : 'text-slate-700 dark:text-slate-300'}`}>
                        {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <span className="inline-block w-2.5 h-2.5 rounded-full bg-primary" />
                    <span className="font-semibold">دراسة مستمرة (مفتوح)</span>
                  </div>
                )}
              </div>

              {isAnswersFrozen ? (
                <span className="text-[10px] text-primary font-bold bg-primary-light dark:bg-primary/25 px-2.5 py-1 rounded-full">
                  🌟 هدأ الشفق: تم رصد الإجابة
                </span>
              ) : (
                <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-full animate-pulse">
                  ✨ الشفق القطبي نشط: بانتظار إجابتك...
                </span>
              )}
            </div>

            <h3 className="font-display font-extrabold text-xl sm:text-2xl text-slate-800 dark:text-slate-100 leading-relaxed text-right md:text-center z-10 relative">
              {currentQuestion.text}
            </h3>

            {/* Answer Feedbacks UI with instant transitions */}
            {currentQuestion.type === 'essay' ? (
              <div className="space-y-6 text-right font-sans" dir="rtl">
                {!isAnswersFrozen ? (
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-slate-500 dark:text-slate-400">صغ جوابك المقالي في الصندوق التالي:</label>
                    <textarea
                      value={essayAnswerText}
                      onChange={(e) => setEssayAnswerText(e.target.value)}
                      placeholder="ابدأ في كتابة الإجابة المقترحة هنا..."
                      rows={5}
                      className="w-full p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 outline-none focus:border-primary text-sm font-medium text-slate-800 dark:text-slate-100 transition-all text-right shadow-inner"
                    />
                    <button
                      type="button"
                      disabled={!essayAnswerText.trim()}
                      onClick={() => {
                        const nextAnswers = [...essayAnswers];
                        nextAnswers[currentIdx] = essayAnswerText.trim();
                        setEssayAnswers(nextAnswers);
                        setIsAnswersFrozen(true);
                      }}
                      className="w-full py-4 bg-primary hover:bg-primary-hover disabled:opacity-40 text-white font-bold rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      <span>تأكيد الإجابة وقراءة الجواب النموذجي</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-5 animate-fade-in text-right">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 space-y-1.5">
                        <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">إجابتك المكتوبة:</span>
                        <p className="text-xs text-slate-705 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">{essayAnswerText || 'لا توجد إجابة مكتوبة.'}</p>
                      </div>
                      <div className="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/10 border border-emerald-150 dark:border-emerald-900 space-y-1.5">
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded">الجواب النموذجي المرصود بذكاء Gemini:</span>
                        <p className="text-xs text-slate-800 dark:text-slate-205 whitespace-pre-wrap leading-relaxed font-semibold">{currentQuestion.correctAnswer || 'لم يتم تحديد إجابة تفصيلية.'}</p>
                      </div>
                    </div>

                    {essayAssessed === null ? (
                      <div className="p-4 rounded-2xl bg-primary/5 dark:bg-primary/10 border border-dashed border-primary/20 space-y-3">
                        <p className="text-xs font-bold text-slate-750 dark:text-slate-200 text-center">بمقارنة صياغتك للأفكار الفائتة، هل ترى أن إجابتك صحيحة ومقبولة؟</p>
                        <div className="flex flex-col sm:flex-row gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setEssayAssessed(true);
                              setEssayAssessments(prev => ({ ...prev, [currentIdx]: true }));
                              setScore(prev => prev + 1);
                              confetti({ particleCount: 60, spread: 50 });
                              playNotificationSound('success');
                            }}
                            className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition-all cursor-pointer text-center"
                          >
                            ✅ إجابتي ملائمة وقريبة للنموذج (+1)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEssayAssessed(false);
                              setEssayAssessments(prev => ({ ...prev, [currentIdx]: false }));
                            }}
                            className="flex-1 py-3 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-650 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-xs transition-all cursor-pointer text-center"
                          >
                            ❌ إجابتي غير متناسقة أو خاطئة (0)
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-xl border border-dotted border-slate-300/60 text-center text-xs font-semibold bg-slate-50 dark:bg-slate-900/40">
                        {essayAssessed ? (
                          <span className="text-emerald-600 dark:text-emerald-400">🎉 رائع! قمت باحتساب الإجابة صحيحة (+1 نقطة في محصلتك).</span>
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400">تم رصد السؤال كإجابة تحتاج لمزيد من المراجعة والتحصيل الفردي.</span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {currentQuestion.options.map((option, oIdx) => {
                  const isSelected = selectedIdx === oIdx;
                  const isCorrect = oIdx === currentQuestion.correctIndex;
                  const showFeedback = isAnswersFrozen;

                  let optClass = 'border-slate-100 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/60 dark:hover:bg-slate-900 text-slate-700 dark:text-slate-200';
                  
                  if (showFeedback) {
                    if (isCorrect) {
                      optClass = 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/20 dark:text-emerald-400';
                    } else if (isSelected) {
                      optClass = 'border-red-500 bg-red-50 text-red-800 dark:bg-red-950/20 dark:text-red-400';
                    } else {
                      optClass = 'opacity-50 border-slate-100 bg-slate-50 text-slate-400 dark:bg-slate-900/40';
                    }
                  }

                  return (
                    <motion.button
                      key={oIdx}
                      disabled={isAnswersFrozen}
                      onClick={() => handleSelectOption(oIdx)}
                      className={`flex items-center justify-between p-4.5 rounded-2xl border text-sm font-bold text-right transition-all duration-200 cursor-pointer ${optClass} ${!isAnswersFrozen ? 'hover:-translate-x-1 hover:border-primary/30' : ''}`}
                      whileTap={{ scale: isAnswersFrozen ? 1 : 0.99 }}
                    >
                      <span>{option}</span>

                      {/* Micro checks/cross icons */}
                      {showFeedback && (
                        <div className="flex-shrink-0 mr-3">
                          {isCorrect && <CheckCircle2 className="w-5 h-5 text-emerald-500 animate-bounce" />}
                          {!isCorrect && isSelected && <XCircle className="w-5 h-5 text-red-500 animate-pulse" />}
                        </div>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            )}

            {/* Interactive Answer explanation segment */}
            <AnimatePresence>
              {isAnswersFrozen && (
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="bg-slate-50 dark:bg-slate-900/40 p-5 rounded-2xl border border-dotted border-slate-200 dark:border-slate-700/80 space-y-2 mt-6 text-right"
                >
                  <div className="flex items-center gap-2 justify-start text-xs font-bold text-primary">
                    <Heart className="w-4 h-4 fill-primary-light dark:fill-none" />
                    <span>التبيان والتحليل العلمي للإجابة والتوضيح الإضافي:</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {currentQuestion.explanation || 'تم إدراج هذا السؤال كاختبار مباشر، جميع الخيارات صياغتها علمية دقيقة.'}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Action button bar */}
          <div className="flex justify-end pt-2 print:hidden">
            {isAnswersFrozen && (
              <button
                onClick={handleNextQuestion}
                className="flex items-center gap-2 px-8 py-3.5 rounded-2xl bg-primary hover:bg-primary-hover text-white font-bold transition-all duration-205 cursor-pointer shadow-md shadow-primary/20"
              >
                <span>{currentIdx + 1 === quiz.questions.length ? 'إنهاء وحساب الدرجة' : 'السؤال التالي'}</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
          </div>

        </div>
      ) : (
        /* Completed Results Screen Panel */
        <div className="space-y-8 animate-fade-in print:bg-white print:p-0">
          
          {/* Circular Graph and scores info card */}
          <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-800 p-8 sm:p-12 rounded-3xl shadow-sm text-center space-y-6 print:border-none print:shadow-none">
            
            <div className="space-y-2">
              <Award className="w-12 h-12 text-primary mx-auto animate-bounce" />
              <h3 className="font-display font-extrabold text-2xl text-slate-800 dark:text-slate-100">تهانينا! لقد أكملت الاختبار بنجاح</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">"{quiz.title}"</p>
            </div>

            {/* Score circle layout */}
            <div className="relative mx-auto w-32 h-32 flex items-center justify-center rounded-full bg-primary-light/50 dark:bg-slate-900 border-4 border-primary">
              <div className="text-center">
                <span className="font-display font-black text-3xl text-primary block">
                  {Math.round((score / quiz.questions.length) * 100)}%
                </span>
                <span className="text-[10px] text-slate-400 font-medium">
                  {score} من أصل {quiz.questions.length} صحيح
                </span>
              </div>
            </div>

            {/* User score assessment feedback banner */}
            <div className="max-w-md mx-auto text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {score === quiz.questions.length ? (
                <span className="p-2 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 font-bold block">علامة كاملة وممتازة! أنت خبير ومتقن لهذا الموضوع بالكامل. 🏆</span>
              ) : score >= quiz.questions.length / 2 ? (
                <span className="p-2 py-1.5 rounded-xl bg-primary-light dark:bg-primary/20 text-primary font-bold block">نتيجة مميزة جداً! استمر في التعلم والدراسة لتسجيل الدرجة النهائية. 👍</span>
              ) : (
                <span className="p-2 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/20 text-red-600 font-bold block">جيد، حاول مراجعة الإجابات الخاطئة وإعادة المحاولة لتحسين نتيجتك وتدريب مهاراتك. 📚</span>
              )}
            </div>

            {/* Print or Direct PDF actions */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2 print:hidden">
              <button
                onClick={handleExportPDF}
                disabled={isGeneratingPdf}
                className="flex items-center gap-1.5 px-4.5 py-2.5 rounded-xl bg-primary hover:bg-primary-hover disabled:bg-slate-400 text-white font-bold text-xs shadow-xs transition-with duration-150 cursor-pointer active:scale-95"
              >
                {isGeneratingPdf ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>جاري تصدير التقرير...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>تصدير وثيقة PDF مفصلة</span>
                  </>
                )}
              </button>

              <button
                onClick={handlePrintQuiz}
                className="flex items-center gap-1.5 px-4.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-xs border border-slate-200/50 dark:border-slate-600 transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>تحميل / طباعة بصيغة PDF</span>
              </button>
              
              <button
                onClick={handleRetake}
                className="flex items-center gap-1.5 px-4.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-xs border border-slate-200/50 dark:border-slate-600 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>إعادة الاختبار</span>
              </button>

              {onShareQuiz && (
                <button
                  onClick={() => onShareQuiz(quiz.id, quiz.title, quiz.description)}
                  className="flex items-center gap-1.5 px-4.5 py-2.5 rounded-xl bg-primary/10 dark:bg-primary-dark/25 text-primary dark:text-primary font-bold text-xs border border-primary/20 transition-colors cursor-pointer hover:bg-primary/20 dark:hover:bg-primary-dark/40"
                  title="نشر ومشاركة"
                >
                  <Share2 className="w-4 h-4" />
                  <span>مشاركة الاختبار ونشره للعامة</span>
                </button>
              )}
            </div>

          </div>

          {/* Completion Certificate Area (Visible & Ornate Accolades) */}
          <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200/50 dark:border-slate-800 p-4 sm:p-10 rounded-3xl space-y-6 text-center select-none relative overflow-hidden print:hidden" dir="rtl">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-amber-500/10 to-transparent rounded-bl-full pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-gradient-to-tr from-primary/15 to-transparent rounded-tr-full pointer-events-none" />

            <div className="max-w-2xl mx-auto border-8 border-double border-amber-300 dark:border-amber-600/60 p-4 xs:p-6 sm:p-12 rounded-2xl bg-white dark:bg-slate-800 shadow-xl space-y-8 relative" id="quiz-completion-certificate">
              {/* Certificate Inner Border Accent */}
              {/* Watermark/Trophy crown */}
              <div className="flex justify-center flex-col items-center">
                <div className="p-3.5 bg-amber-50 dark:bg-amber-950/30 rounded-full text-amber-500 mb-2 border border-amber-100 dark:border-amber-900/40">
                  <Award className="w-11 h-11" />
                </div>
                <h4 className="font-display font-black text-sm uppercase tracking-widest text-amber-600 dark:text-amber-400">شهادة إتمام وتفوق أكاديمية</h4>
                <p className="text-[10px] text-slate-400 font-serif">ممنوحة بكل فخر من منصة Quiz Space الأكاديمية</p>
              </div>

              <div className="space-y-4">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium font-sans">تُمنح هذه الوثيقة المعتمدة تقديراً وتكريماً للناجح:</p>
                <h3 className="font-display font-extrabold text-3xl text-primary border-b-2 border-dashed border-primary/45 pb-3 max-w-sm mx-auto text-center font-serif leading-none">
                  {takerName || userName || 'طالب متميز'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-semibold max-w-md mx-auto">
                  بموجب عبوره التفاعلي، واجتيازه الناجح، مكللاً بمراتب التميز العلمي والثقافي في اختبار:
                </p>
                <h2 className="font-display font-black text-xl sm:text-2xl text-slate-805 dark:text-slate-100 leading-tight">
                  « {quiz.title} »
                </h2>
              </div>

              <div className="pt-6 border-t border-slate-100 dark:border-slate-750/80 flex flex-col sm:flex-row items-center justify-between gap-6 text-slate-500 text-[10.5px] sm:px-4">
                <div className="text-right">
                  <span className="block text-slate-400 text-[9.5px]">النسبة ومستوى المعدل:</span>
                  <span className="font-bold text-amber-600 dark:text-amber-400 font-mono text-sm">{score} من {quiz.questions.length} ({Math.round((score / quiz.questions.length) * 100)}%)</span>
                </div>
                <div className="text-center">
                  <span className="block text-slate-400 text-[9.5px]">تاريخ إصدار الشهادة:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                </div>
                <div className="text-left flex flex-col items-center sm:items-end">
                  <span className="block text-slate-400 text-[9.5px]">رقم التحقق للمنصة:</span>
                  <span className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded font-mono text-[8px] font-bold">QS-CERTIFICATE-{(quiz.id || 'VALID').slice(0, 8).toUpperCase()}</span>
                </div>
              </div>
            </div>

            {/* Dynamic Landscape A4 PDF Download Button */}
            <div className="flex items-center justify-center pt-2">
              <button
                type="button"
                onClick={async () => {
                  setIsGeneratingPdf(true);
                  try {
                    const element = document.getElementById('quiz-completion-certificate');
                    if (!element) return;
                    const { default: html2canvas } = await import('html2canvas');
                    const { jsPDF } = await import('jspdf');

                    // Capture certificate as image representation
                    const canvas = await html2canvas(element, {
                      scale: 3, // HD quality output
                      useCORS: true,
                      allowTaint: true,
                      backgroundColor: '#ffffff',
                      onclone: (clonedDoc) => {
                        const win = clonedDoc.defaultView;
                        if (win) {
                          const originalGetComputedStyle = win.getComputedStyle;
                          win.getComputedStyle = function (el, pseudoElt) {
                            const style = originalGetComputedStyle(el, pseudoElt);
                            return new Proxy(style, {
                              get(target, prop) {
                                if (prop === 'getPropertyValue') {
                                  return function (propertyName: string) {
                                    const val = target.getPropertyValue(propertyName);
                                    if (typeof val === 'string' && val.includes('oklch')) {
                                      return replaceOklchColors(val);
                                    }
                                    return val;
                                  };
                                }
                                const value = target[prop as any];
                                if (typeof value === 'string' && value.includes('oklch')) {
                                  return replaceOklchColors(value);
                                }
                                const valFunc = value as any;
                                if (typeof valFunc === 'function') {
                                  return valFunc.bind(target);
                                }
                                return value;
                              }
                            });
                          };
                        }
                      }
                    });

                    const imgData = canvas.toDataURL('image/png', 1.0);
                    
                    // Construct A4 landscape PDF document representation
                    const pdf = new jsPDF({
                      orientation: 'landscape',
                      unit: 'pt',
                      format: 'a4'
                    });
                    
                    const width = pdf.internal.pageSize.getWidth();
                    const height = pdf.internal.pageSize.getHeight();
                    
                    // Standard frame margin spacing inside landscape layout
                    pdf.addImage(imgData, 'PNG', 45, 45, width - 90, height - 90);
                    pdf.save(`شهادة_تفوق_أكاديمية_${takerName || userName || 'طالب'}.pdf`);
                    
                    confetti({ particleCount: 80, spread: 60 });
                    playNotificationSound('success');
                  } catch (e) {
                    console.error(e);
                    alert('تعذر توليد وطباعة وثيقة PDF للشهادة.');
                  } finally {
                    setIsGeneratingPdf(false);
                  }
                }}
                disabled={isGeneratingPdf}
                className="flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-amber-600 hover:bg-amber-500 disabled:bg-slate-400 text-white font-black text-xs shadow-md transition-all cursor-pointer active:scale-95 duration-150"
              >
                <Award className="w-4 h-4 animate-bounce" />
                <span>{isGeneratingPdf ? 'جاري صياغة شهادتك المعتمدة للطباعة...' : 'تحميل شهادة إتمام التحدي المعتمدة (PDF)'}</span>
              </button>
            </div>
          </div>

          {/* Ratings & Star review submissions panel */}
          <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-800 p-6 sm:p-8 rounded-3xl shadow-xs space-y-5 print:hidden">
            <h4 className="font-display font-bold text-lg text-slate-800 dark:text-slate-100">تقييم الاختبار ودعم ومشاركة الناشر</h4>
            
            {isReviewSubmitted ? (
              <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/10 text-emerald-600 dark:text-emerald-400 text-xs font-bold text-center">
                شكراً جزيلاً! لتقديرك وجهودك، تم تسجيل درجاتك وتقييمك وملاحظاتك على الاختبار بنجاح في ملفك والناشر.
              </div>
            ) : (
              <div className="space-y-4">
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">اسمك لتسجيل النتيجة:</label>
                    <input
                      type="text"
                      value={takerName}
                      onChange={(e) => setTakerName(e.target.value)}
                      placeholder="اكتب اسمك الثلاثي من فضلك"
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-4 py-2.5 rounded-xl outline-none text-xs text-slate-800 dark:text-slate-100 focus:border-primary transition-all font-semibold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">تقييم جولة الأسئلة مجملاً:</label>
                    <div className="flex items-center gap-1.5 py-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          onClick={() => setRating(star)}
                          className="transform transition-transform hover:scale-125"
                        >
                          <Star
                            className={`w-6 h-6 ${star <= rating ? 'text-amber-500 fill-amber-500' : 'text-slate-300 dark:text-slate-600'}`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">ملاحظاتك للناشر أو اقتراحات لتطوير المنصة:</label>
                  <textarea
                    rows={2}
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="اكتب ما فادك أو ما يحتاج للتعديل في الاختبار..."
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-4 py-2 rounded-xl outline-none text-xs text-slate-800 dark:text-slate-100 focus:border-primary transition-all"
                  />
                </div>

                <button
                  onClick={handleSaveResult}
                  disabled={isSubmittingReview}
                  className="w-full py-3 rounded-2xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmittingReview ? 'جاري تدوين نتيجتك...' : 'حفظ النتيجة وتقييم الاختبار'}
                </button>

              </div>
            )}
          </div>

          {/* Printable Layout Sheet (Hidden from screen view, only active during native print commands) */}
          <div className="hidden print:block space-y-6 pt-10 text-slate-800 bg-white">
            <div className="border-b-2 border-slate-300 pb-4 text-center">
              <h2 className="text-2xl font-bold">{quiz.title}</h2>
              <p className="text-sm text-slate-500 mt-1">{quiz.description}</p>
              <p className="text-xs text-slate-400 mt-2">الاختبار مطبوع من منصة Quiz Space ومعد من قبل: {quiz.creatorName}</p>
            </div>

            <div className="space-y-6 pt-4">
              {quiz.questions.map((q, idx) => (
                <div key={idx} className="space-y-2 border-b border-slate-200 pb-4">
                  <h4 className="text-sm font-bold">س {idx + 1}: {q.text}</h4>
                  
                  {q.type === 'mcq' ? (
                    <div className="grid grid-cols-2 gap-2 pl-6 pt-1 text-xs">
                      {q.options.map((opt, oIdx) => (
                        <div key={oIdx} className="flex items-center gap-2">
                          <div className={`w-3.5 h-3.5 rounded-full border border-slate-400 flex items-center justify-center ${oIdx === q.correctIndex ? 'bg-black' : ''}`} />
                          <span>{opt}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex gap-4 pl-6 pt-1 text-xs">
                      <div className="flex items-center gap-1">
                        <div className={`w-3.5 h-3.5 rounded-full border border-slate-400 flex items-center justify-center ${q.correctIndex === 0 ? 'bg-black' : ''}`} />
                        <span>صح</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className={`w-3.5 h-3.5 rounded-full border border-slate-400 flex items-center justify-center ${q.correctIndex === 1 ? 'bg-black' : ''}`} />
                        <span>خطأ</span>
                      </div>
                    </div>
                  )}

                  <div className="text-xs text-slate-500 bg-slate-100 p-2 rounded-md mt-2 font-medium">
                    الإجابة الصحيحة المقررة: الخيار رقم ({q.correctIndex + 1}) - {q.options[q.correctIndex]}
                    <br />
                    الشرح والتوضيح: {q.explanation || 'تم إدراج هذا السؤال كاختبار مباشر.'}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Hidden high-fidelity template for PDF generation */}
          <div 
            id="quiz-pdf-export-content" 
            className="text-right p-12 bg-white text-slate-805 font-sans"
            style={{ 
              position: 'absolute', 
              top: '-9999px', 
              left: '-9999px', 
              width: '794px', 
              direction: 'rtl' 
            }}
          >
            {/* Decorative Header Banner */}
            <div className="flex items-center justify-between border-b-2 border-primary pb-6 mb-8 mb-4">
              <div>
                <h1 className="text-2xl font-black text-primary font-display">منصة Quiz Space</h1>
                <p className="text-xs text-slate-500 font-semibold">المنصة الأكاديمية الذكية لإنشاء وحل الاختبارات</p>
              </div>
              <div className="text-left">
                <span className="inline-block px-3.5 py-1.5 bg-primary/10 text-primary rounded-xl font-bold text-xs border border-primary/20">
                  وثيقة تفصيلية معتمدة
                </span>
                <p className="text-[10px] text-slate-400 mt-1.5 font-mono">{new Date().toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
              </div>
            </div>

            {/* Title & Introduction */}
            <div className="bg-slate-50 border border-slate-200/60 p-6 rounded-2xl mb-8 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-primary block mb-0.5">تقرير نتائج الطالب:</span>
                  <h2 className="text-xl font-bold text-slate-900 leading-tight">{quiz.title}</h2>
                </div>
                {/* Score box */}
                <div className="text-center px-5 py-3 bg-primary text-white rounded-xl shadow-xs">
                  <span className="block text-2xl font-black leading-none">{Math.round((score / quiz.questions.length) * 100)}%</span>
                  <span className="text-[10px] opacity-90 mt-1 block">النسبة المحققة</span>
                </div>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed font-medium">
                {quiz.description || "لا يوجد وصف إضافي متوفر."}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-200/50 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold">اسم الطالب الممتحن:</span>
                  <span className="text-slate-800 font-bold">{takerName || userName || 'طالب مجهول'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold">أستاذ/ناشر الاختبار:</span>
                  <span className="text-slate-800 font-bold">{quiz.creatorName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold">الدرجة المحصلة:</span>
                  <span className="text-slate-800 font-bold font-mono">{score} من أصل {quiz.questions.length}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold">تقدير التقييم الورقي:</span>
                  <span className={`font-bold ${score === quiz.questions.length ? 'text-emerald-600' : score >= quiz.questions.length / 2 ? 'text-primary' : 'text-red-500'}`}>
                    {score === quiz.questions.length ? 'ممتاز مع مرتبة الشرف 🏆' : score >= quiz.questions.length / 2 ? 'جيد جداً / مجتاز 👍' : 'غير كافٍ / يحتاج إعادة 📚'}
                  </span>
                </div>
              </div>
            </div>

            {/* Detailed questions list */}
            <div className="space-y-6">
              <h3 className="text-sm font-bold text-slate-800 border-r-4 border-primary pr-3.5 mb-4">تفاصيل إجابات الأسئلة</h3>
              {quiz.questions.map((q, qIdx) => {
                const userAnswerIdx = userAnswers[qIdx];
                const isEssayCorrect = essayAssessments[qIdx] === true;
                const isCorrect = q.type === 'essay' ? isEssayCorrect : userAnswerIdx === q.correctIndex;
                
                return (
                  <div key={q.id || qIdx} className="border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs break-inside-avoid text-right" dir="rtl">
                    <div className="flex items-start justify-between gap-3 border-b border-light-200 pb-2">
                      <h4 className="text-sm font-bold text-slate-900 leading-relaxed text-right flex-1">
                        س {qIdx + 1}: {q.text}
                      </h4>
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold shrink-0 ${
                        isCorrect 
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-105' 
                          : 'bg-red-50 text-red-700 border border-red-105'
                      }`}>
                        {isCorrect ? 'إجابة صحيحة ✓' : 'إجابة غير صحيحة ✗'}
                      </span>
                    </div>

                    {/* Displaying Options with Ticks/Crosses */}
                    {q.type === 'essay' ? (
                      <div className="space-y-3 pl-0 text-xs text-right">
                        <div className="p-3 bg-slate-50 rounded-xl space-y-1 border border-slate-100">
                          <span className="text-[10px] font-bold text-primary block">كتبت كإجابة ومحاولة:</span>
                          <p className="text-slate-700 dark:text-slate-300 italic whitespace-pre-wrap">{essayAnswers[qIdx] || 'لم يتم تسجيل إجابة مكتوبة.'}</p>
                        </div>
                        <div className="p-3 bg-emerald-50/40 rounded-xl space-y-1 border border-emerald-100/50">
                          <span className="text-[10px] font-bold text-emerald-800 block">الجواب النموذجي المرصود بذكاء Gemini:</span>
                          <p className="text-emerald-950 font-semibold whitespace-pre-wrap">{q.correctAnswer || 'لا يوجد إجابة نموذجية مسجلة مسبقاً.'}</p>
                        </div>
                      </div>
                    ) : q.type === 'mcq' ? (
                      <div className="grid grid-cols-2 gap-3 pl-6 text-xs text-right" dir="rtl">
                        {q.options.map((opt, oIdx) => {
                          const isUserSelected = userAnswerIdx === oIdx;
                          const isThisCorrect = oIdx === q.correctIndex;

                          let itemStyle = "border-slate-100 bg-slate-50 text-slate-600";
                          let indicator = "○";
                          if (isThisCorrect) {
                            itemStyle = "border-emerald-300 bg-emerald-50 text-emerald-800 font-semibold";
                            indicator = "✓";
                          } else if (isUserSelected) {
                            itemStyle = "border-red-300 bg-red-50 text-red-800 font-semibold";
                            indicator = "✗";
                          }

                          return (
                            <div key={oIdx} className={`flex items-center gap-2 p-2.5 border rounded-xl text-right ${itemStyle}`} style={{ direction: 'rtl' }}>
                              <span className="font-mono text-sm leading-none mr-1">{indicator}</span>
                              <span className="mr-1">{opt}</span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3 pl-6 text-xs text-right" dir="rtl">
                        {/* True/False Options represented beautifully */}
                        {[0, 1].map((oIdx) => {
                          const isUserSelected = userAnswerIdx === oIdx;
                          const isThisCorrect = oIdx === q.correctIndex;
                          const label = oIdx === 0 ? 'صح' : 'خطأ';

                          let itemStyle = "border-slate-100 bg-slate-50 text-slate-600";
                          let indicator = "○";
                          if (isThisCorrect) {
                            itemStyle = "border-emerald-300 bg-emerald-50 text-emerald-800 font-semibold";
                            indicator = "✓";
                          } else if (isUserSelected) {
                            itemStyle = "border-red-300 bg-red-50 text-red-800 font-semibold";
                            indicator = "✗";
                          }

                          return (
                            <div key={oIdx} className={`flex items-center gap-2 p-2.5 border rounded-xl text-right ${itemStyle}`} style={{ direction: 'rtl' }}>
                              <span className="font-mono text-sm leading-none mr-1">{indicator}</span>
                              <span className="mr-1">{label}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Question Info Footer Area */}
                    <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-dashed border-slate-200 text-right">
                      <div className="font-bold text-primary mb-1">الإجابة وبناء التفوق:</div>
                      <p className="leading-relaxed">
                        {q.type === 'essay' ? (
                          <>
                            <span>هذا السؤال من النوع الإنشائي المقالي المفتوح، وتعتمد درجتُه على التقييم الذاتي بمطابقة إجابتك بالجواب الفعلي.</span>
                          </>
                        ) : (
                          <>
                            عملية الاختيار النموذجي تصب في <span className="bg-emerald-100 text-emerald-950 px-1 py-0.5 rounded font-bold">"{q.options[q.correctIndex] || (q.correctIndex === 0 ? 'صح' : 'خطأ')}"</span>.
                          </>
                        )}
                        <br />
                        <span className="text-slate-500 font-medium block mt-1">{q.explanation || 'تم تضمين هذا السؤال لقياس وتوجيه المعرفة المباشرة بمصداقية.'}</span>
                      </p>
                    </div>

                    {/* Rate Question segment */}
                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 mt-2">
                      <span className="text-[10px] sm:text-xs text-slate-400 dark:text-slate-500 font-medium">قيم جودة وفائدة هذا السؤال:</span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleRateQuestion(q.id || `q-${qIdx}`, q.text, 'like')}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] sm:text-xs font-semibold cursor-pointer transition-all ${
                            questionRatings[q.id || `q-${qIdx}`] === 'like'
                              ? 'bg-emerald-500 text-white font-bold border border-emerald-600 shadow-xs'
                              : 'bg-slate-50 dark:bg-slate-900 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/55 dark:border-slate-700/60'
                          }`}
                          title="هذا السؤال مفيد وممتاز"
                        >
                          <ThumbsUp className={`w-3.5 h-3.5 ${questionRatings[q.id || `q-${qIdx}`] === 'like' ? 'fill-white' : ''}`} />
                          <span>أعجبني</span>
                        </button>
                        <button
                          onClick={() => handleRateQuestion(q.id || `q-${qIdx}`, q.text, 'dislike')}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] sm:text-xs font-semibold cursor-pointer transition-all ${
                            questionRatings[q.id || `q-${qIdx}`] === 'dislike'
                              ? 'bg-red-500 text-white font-bold border border-red-600 shadow-xs'
                              : 'bg-slate-50 dark:bg-slate-900 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/55 dark:border-slate-705/60'
                          }`}
                          title="هذا السؤال يحتاج إلى تعديل أو غير واضح"
                        >
                          <ThumbsDown className={`w-3.5 h-3.5 ${questionRatings[q.id || `q-${qIdx}`] === 'dislike' ? 'fill-white' : ''}`} />
                          <span>لم يعجبني</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Closing Signature Area */}
            <div className="mt-12 pt-8 border-t border-slate-200 flex items-center justify-between text-slate-400 text-[10px]">
              <span>رقم التحقق الحسي للرابط: {quiz.id}</span>
              <span>منصة Quiz Space - جميع الحقوق محفوظة لغايات التعليم المستمر</span>
            </div>
          </div>

        </div>
      )}

    </div>
  );
}
