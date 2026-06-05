/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Quiz } from '../types';
import { BookOpen, Star, Play, Share2, Search, ArrowLeft, RefreshCw, FileText, CheckCircle, Sparkles, Trash2, Cpu, Trophy, Layers } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { translations } from '../lib/i18n';
import CosmicLogo from './CosmicLogo';


interface LandingPageProps {
  quizzes: Quiz[];
  isLoading: boolean;
  currentUserEmail?: string | null;
  currentUserId?: string | null;
  onRefresh: () => void;
  onStartQuiz: (quizId: string) => void;
  onCreateQuizTab: () => void;
  onShareQuiz: (quizId: string, quizTitle: string, quizDescription?: string) => void;
  onEditQuiz?: (quiz: Quiz) => void;
  onDeleteQuiz?: (quizId: string) => void;
  lang?: 'ar' | 'en';
  onLoginClick?: () => void;
}

export default function LandingPage({
  quizzes,
  isLoading,
  currentUserEmail,
  currentUserId,
  onRefresh,
  onStartQuiz,
  onCreateQuizTab,
  onShareQuiz,
  onEditQuiz,
  onDeleteQuiz,
  lang = 'ar',
  onLoginClick
}: LandingPageProps) {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [quizToDelete, setQuizToDelete] = React.useState<string | null>(null);

  const t = translations[lang];
  const isAr = lang === 'ar';
  const isGuest = !currentUserId || currentUserId.startsWith('user-');

  const filteredQuizzes = quizzes.filter(
    (q) =>
      q.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (q.description || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.creatorName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-12 pb-16" dir={isAr ? 'rtl' : 'ltr'}>
      
      {/* Hero Section with animated elements */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#101726] via-primary-dark/90 to-[#0b0f19] text-white p-5 sm:p-8 md:p-12 shadow-2xl border border-primary/25">
        {/* Subtle mesh background glows */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-primary/10 rounded-full blur-3xl pointer-events-none animate-pulse" />
        <div className="absolute bottom-0 left-0 w-60 h-60 bg-gradient-to-tr from-primary/15 to-transparent rounded-full blur-2xl pointer-events-none" />
        
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
          <div className="md:col-span-8 space-y-6 text-right" style={{ textAlign: isAr ? 'right' : 'left' }}>
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/20 border border-primary/30 text-primary-light text-xs font-semibold"
            >
              <span className="w-1.5 h-1.5 bg-primary rounded-full animate-ping" />
              <span>{t.heroBadge}</span>
            </motion.div>

            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="font-display text-3xl sm:text-5xl font-black leading-tight tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-200 bg-clip-text"
            >
              {t.heroTitle}
            </motion.h2>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl font-normal"
            >
              {t.heroDescription}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className={`flex flex-wrap items-center gap-4 pt-4 ${isAr ? 'justify-start' : 'justify-start'}`}
            >
              <button
                onClick={onCreateQuizTab}
                className="flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary hover:bg-primary-hover text-white font-bold text-xs sm:text-sm shadow-lg shadow-primary/30 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
              >
                <BookOpen className="w-4.5 h-4.5" />
                <span>{t.addQuizBtn}</span>
              </button>
              
              <a
                href="#recent-quizzes"
                className="flex items-center gap-1.5 px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white border border-white/10 font-bold text-xs sm:text-sm transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
              >
                <span>{t.browseQuizzesBtn}</span>
              </a>
            </motion.div>
          </div>

          {/* Majestic Bobbing 3D Logo Side Banner */}
          <div className="hidden md:flex md:col-span-4 justify-center items-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ 
                opacity: 1, 
                scale: 1,
              }}
              transition={{
                opacity: { duration: 0.6 },
                scale: { duration: 0.6 },
              }}
              className="relative w-56 h-56 sm:w-64 sm:h-64 select-none"
            >
              {/* Outer soft glowing background radial shadow */}
              <div className="absolute inset-4 rounded-full bg-primary/25 blur-3xl pointer-events-none animate-pulse" />
              
              <CosmicLogo className="w-full h-full" animate={true} />
            </motion.div>
          </div>
        </div>
      </div>

      {/* Statistics Banner / Interactive counters */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        {[
          { 
            label: t.activeQuizzes, 
            val: `${quizzes.length}`, 
            color: 'text-primary',
            secColor: 'bg-primary/5 dark:bg-primary/15 border-primary/10 dark:border-primary/20',
            icon: <Layers className="w-5 h-5 text-primary" />
          },
          { 
            label: t.totalPlays, 
            val: `${quizzes.reduce((acc, q) => acc + (q.totalPlays || 0), 0)}`, 
            color: 'text-emerald-600 dark:text-emerald-400',
            secColor: 'bg-emerald-550/5 dark:bg-emerald-500/15 border-emerald-500/10 dark:border-emerald-500/20',
            icon: <Trophy className="w-5 h-5 text-emerald-500" />
          },
          { 
            label: t.aiEngines, 
            val: 'Gemini 2.5 Flash', 
            color: 'text-purple-600 dark:text-purple-400',
            secColor: 'bg-purple-550/5 dark:bg-purple-500/15 border-purple-500/10 dark:border-purple-500/20',
            icon: <Cpu className="w-5 h-5 text-purple-500" />
          },
          { 
            label: t.avgRating, 
            val: '4.9 ★', 
            color: 'text-amber-600 dark:text-amber-400',
            secColor: 'bg-amber-550/5 dark:bg-amber-500/15 border-amber-500/10 dark:border-amber-550/20',
            icon: <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
          }
        ].map((stat, i) => (
          <motion.div 
            key={i} 
            whileHover={{ y: -5, scale: 1.02 }}
            transition={{ type: "spring", stiffness: 350, damping: 18 }}
            className="bg-white dark:bg-[#0f172a] border border-slate-100 dark:border-slate-800 p-5 rounded-2.5xl flex items-center justify-between shadow-[0_4px_16px_rgba(30,41,59,0.015)] dark:shadow-none transition-all duration-300 relative overflow-hidden group select-none"
          >
            <div className="space-y-1 text-right flex-1" style={{ textAlign: isAr ? 'right' : 'left' }}>
              <span className="text-[10.5px] text-slate-400 dark:text-slate-500 font-black block tracking-wide uppercase">{stat.label}</span>
              <span className={`text-lg sm:text-xl font-black font-display tracking-tight ${stat.color} block`}>{stat.val}</span>
            </div>
            <div className={`p-2.5 rounded-2xl border flex items-center justify-center transition-transform duration-300 group-hover:scale-110 shrink-0 ${stat.secColor}`}>
              {stat.icon}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Friendly Guest Welcome Board / Login CTA */}
      {isGuest && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-indigo-50 via-slate-50 to-purple-50 dark:from-[#1e1b4b]/30 dark:via-[#111827]/40 dark:to-[#2e1065]/20 border border-indigo-100/60 dark:border-indigo-900/40 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6"
        >
          {/* Decorative background circle */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-24 h-24 bg-purple-500/10 rounded-full blur-xl pointer-events-none" />
          
          <div className="space-y-2 flex-1 text-right" style={{ textAlign: isAr ? 'right' : 'left' }}>
            <h4 className="font-display font-black text-base sm:text-lg text-indigo-950 dark:text-indigo-200 flex items-center gap-2 justify-start select-none">
              <span>🚀 {isAr ? 'أنت تتصفح حالياً كطالب زائر!' : 'You are browsing as a Guest!'}</span>
            </h4>
            <p className="text-xs text-slate-600 dark:text-indigo-250/80 leading-relaxed font-semibold">
              {isAr 
                ? 'تفعيل حسابك بـ Google يحفظ إجاباتك تلقائياً لجميع المحاولات، يصدر شهادات ذكية وموثقة مخصصة باسمك، ويتيح لك منافسة زملائك في أعلى لوحات المتصدرين.'
                : 'Signing in with Google unlocks auto-saving for all attempts, awards beautifully customized PDF certificates of honor, and registers your best times on active live leaderboards.'}
            </p>
          </div>
          
          <button
            onClick={onLoginClick}
            className="flex-shrink-0 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-primary hover:from-indigo-550 hover:to-primary-hover hover:scale-103 text-white font-black text-xs sm:text-sm shadow-md shadow-indigo-600/25 transition-all duration-200 cursor-pointer flex items-center gap-2 hover:-translate-y-0.5 active:translate-y-0"
          >
            <span>{isAr ? 'تفعيل الحساب مجاناً بـثانيـة واحدة 🌌' : 'Activate Free Account in 1-Sec 🌌'}</span>
          </button>
        </motion.div>
      )}

      {/* Main Interactive Quizzes Showcase list */}
      <div id="recent-quizzes" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 text-right" style={{ textAlign: isAr ? 'right' : 'left' }}>
            <h3 className="font-display text-xl sm:text-2xl font-bold text-slate-850 dark:text-slate-100">
              {t.catalogTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
              {t.catalogSubTitle}
            </p>
          </div>
          
          <button 
            onClick={onRefresh}
            className="flex items-center justify-center gap-1.5 text-xs text-primary bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-705 font-bold transition-all cursor-pointer"
            disabled={isLoading}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{t.refreshBtn}</span>
          </button>
        </div>

        {/* Search controls row */}
        <div className="relative">
          <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-slate-400">
            <Search className="w-5 h-5" />
          </div>
          <input
            type="text"
            placeholder={t.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white dark:bg-slate-800 pr-11 pl-4 py-3 sm:py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700/80 outline-none text-sm text-slate-850 dark:text-slate-100 placeholder-slate-400 focus:border-primary focus:ring-1 focus:ring-primary dark:focus:border-primary transition-all duration-200"
          />
        </div>

        {/* Quizzes List rendering */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-slate-500 dark:text-slate-400 animate-pulse font-bold">{t.loadingQuizzes}</p>
          </div>
        ) : filteredQuizzes.length === 0 ? (
          <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 rounded-3xl p-6 sm:p-12 text-center max-w-xl mx-auto space-y-4">
            <FileText className="w-12 h-12 mx-auto text-slate-400" />
            <h4 className="font-display font-bold text-lg text-slate-700 dark:text-slate-200">{t.noQuizzesFound}</h4>
            <p className="text-xs text-slate-500 dark:text-slate-405 leading-relaxed">
              {t.noQuizzesSub}
            </p>
            <button
              onClick={onCreateQuizTab}
              className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white font-bold text-xs transition-colors cursor-pointer"
            >
              {t.createFirstQuiz}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <AnimatePresence mode="popLayout">
              {filteredQuizzes.map((quiz, idx) => (
                <motion.div
                  key={quiz.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.25, delay: Math.min(idx * 0.05, 0.4) }}
                  onClick={() => onStartQuiz(quiz.id)}
                  className="group relative bg-white dark:bg-[#0f172a] border border-slate-100/70 dark:border-slate-800/80 p-6 rounded-[24px] cursor-pointer shadow-[0_4px_20px_rgba(30,41,59,0.012)] dark:shadow-none hover:shadow-[0_12px_32px_rgba(30,41,59,0.04)] dark:hover:border-primary/50 hover:border-primary/30 hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between overflow-hidden"
                >
                  <div className="space-y-4">
                    
                    {/* Header: Title or Badge */}
                    <div className="flex items-start justify-between gap-3 flex-row-reverse" dir="ltr">
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-black text-primary bg-primary/10 px-2.5 py-1 rounded-lg">
                        <Sparkles className="w-3.5 h-3.5" />
                        {quiz.questions.length} {t.questionsCount}
                      </span>
                      
                      {/* Rating Block */}
                      {quiz.ratingsCount > 0 ? (
                        <div className="flex items-center gap-1.5 text-xs text-amber-500 bg-amber-500/5 dark:bg-amber-950/20 px-2.5 py-1 rounded-lg font-bold border border-amber-500/10 dark:border-amber-500/5">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          <span>{quiz.avgRating} ({quiz.ratingsCount} {t.ratingLabel})</span>
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-400 bg-slate-50 dark:bg-slate-800/40 px-2 py-0.5 rounded-md font-bold">{t.unrated}</span>
                      )}
                    </div>

                    {/* Info */}
                    <div className="space-y-1 block" style={{ textAlign: isAr ? 'right' : 'left' }}>
                      <h4 className="font-display font-black text-lg text-slate-800 dark:text-slate-100 group-hover:text-primary transition-colors duration-200 leading-tight">
                        {quiz.title}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                        {quiz.description || (isAr ? 'لم يتم كتابة وصف توضيحي تفصيلي لهذا الاختبار العام.' : 'No detailed description written for this public quiz.')}
                      </p>
                    </div>

                  </div>

                  {/* Footer Stats & Actions */}
                  <div className={`flex items-center justify-between border-t border-slate-50 dark:border-slate-800/80 pt-4 mt-5 ${isAr ? 'flex-row' : 'flex-row-reverse'}`} dir={isAr ? 'rtl' : 'ltr'}>
                    <div className="text-[11px] text-slate-400 font-bold whitespace-nowrap">
                      {t.byCreator} <span className="font-semibold text-slate-600 dark:text-slate-300">{quiz.creatorName}</span>
                      <span className="mx-1.5">•</span>
                      <span>{t.playedTimes.replace('{count}', String(quiz.totalPlays || 0))}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onShareQuiz(quiz.id, quiz.title, quiz.description);
                        }}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 text-slate-500 hover:text-primary dark:text-slate-350 dark:hover:text-primary transition-all duration-200 hover:scale-105 cursor-pointer border border-transparent hover:border-slate-100 dark:hover:border-slate-750"
                        title={t.shareTooltip}
                      >
                        <Share2 className="w-4 h-4" />
                      </button>

                      {/* Admin/Creator Edit and Delete controls */}
                      {(currentUserEmail === 'yo01009950871@gmail.com' || (currentUserId && quiz.creatorId === currentUserId)) && (
                        <>
                          {onEditQuiz && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditQuiz(quiz);
                              }}
                              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 text-amber-500 hover:text-amber-600 dark:text-amber-400 dark:hover:text-amber-300 hover:bg-amber-100/40 dark:hover:bg-amber-950/20 transition-all duration-200 hover:scale-105 cursor-pointer border border-transparent hover:border-amber-200/20"
                              title={t.editTooltip}
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                              </svg>
                            </button>
                          )}
                          {onDeleteQuiz && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setQuizToDelete(quiz.id);
                              }}
                              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 text-red-500 hover:text-red-650 dark:text-red-400 dark:hover:text-red-300 hover:bg-red-100/40 dark:hover:bg-red-950/20 transition-all duration-200 hover:scale-105 cursor-pointer border border-transparent hover:border-red-200/20"
                              title={t.deleteTooltip}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </>
                      )}

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onStartQuiz(quiz.id);
                        }}
                        className="flex items-center justify-center gap-1.5 px-4.5 py-2.5 text-xs font-black text-white bg-gradient-to-r from-primary to-primary-hover hover:scale-103 shadow-md shadow-primary/10 rounded-xl transition-all duration-200 cursor-pointer"
                      >
                        <span>{t.startPlayBtn}</span>
                        <Play className={`w-3 h-3 fill-white ${isAr ? '' : 'rotate-180'}`} />
                      </button>
                    </div>
                  </div>

                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Non-blocking Custom Confirm Delete Dialog Modals */}
      <AnimatePresence>
        {quizToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs select-none">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-150 dark:border-slate-700 max-w-sm w-full p-6 shadow-xl space-y-5 text-right w-80 sm:w-96"
              dir={isAr ? 'rtl' : 'ltr'}
            >
              <div className="flex items-center gap-3 justify-start flex-row bg-red-50 dark:bg-red-950/25 p-3.5 rounded-2xl border border-red-100 dark:border-red-950/40">
                <div className="p-2 bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-450 rounded-xl flex-shrink-0 animate-bounce">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div className="text-right">
                  <h4 className="font-display font-black text-sm text-red-800 dark:text-red-300">
                    {isAr ? 'تأكيد حذف الاختبار نهائياً' : 'Confirm Delete Quiz'}
                  </h4>
                  <p className="text-[10px] text-red-600 dark:text-red-400 font-bold mt-0.5">
                    {isAr ? 'إجراء خطير ومستديم وقاطع' : 'This action is permanent and cannot be undone'}
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-900 dark:text-slate-100 leading-relaxed font-black">
                {isAr 
                  ? 'هل أنت متأكد من رغبتك في حذف هذا الاختبار نهائياً؟ سيتم إزالته بالكامل من خوادم قاعدة البيانات، واللوحات، والنتائج، ولا يمكن استرجاعه مجدداً.'
                  : 'Are you sure you want to permanently delete this quiz? It will be fully removed from database servers, dashboards, and completions forever.'}
              </p>

              <div className="flex items-center gap-2.5 pt-1.5 justify-end">
                <button
                  type="button"
                  onClick={() => setQuizToDelete(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer border border-slate-200/50 dark:border-slate-600/30"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (onDeleteQuiz && quizToDelete) {
                      onDeleteQuiz(quizToDelete);
                    }
                    setQuizToDelete(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-650 text-white text-xs font-black shadow-md shadow-red-600/15 transition-all cursor-pointer"
                >
                  {isAr ? 'تأكيد الحذف 🗑' : 'Delete Quiz 🗑'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
