/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Question, Quiz } from '../types';
import { Plus, Trash2, Camera, Sparkles, Wand2, Save, FileText, ChevronLeft, Image as ImageIcon, HelpCircle, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { createQuiz, updateQuiz } from '../lib/db';
import { translations } from '../lib/i18n';
import { getApiUrl } from '../lib/origin';

interface QuizCreatorProps {
  userId: string;
  userName: string;
  onQuizCreated: () => void;
  quizToEdit?: Quiz | null;
  onCancelEdit?: () => void;
  lang?: 'ar' | 'en';
}

// Function to load pdf.js from CDN dynamically
const loadPdfJS = (): Promise<any> => {
  return new Promise((resolve, reject) => {
    if ((window as any).pdfjsLib) {
      resolve((window as any).pdfjsLib);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.min.js';
    script.onload = () => {
      const pdfjs = (window as any).pdfjsLib;
      pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';
      resolve(pdfjs);
    };
    script.onerror = () => {
      reject(new Error('فشل تحميل مكتبة قارئ الـ PDF من الخادم الخارجي.'));
    };
    document.body.appendChild(script);
  });
};

// Extracts text page-by-page from an uploaded PDF
const extractTextFromPdf = async (file: File): Promise<string> => {
  const pdfjs = await loadPdfJS();
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
  let fullText = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items.map((item: any) => item.str).join(' ');
    fullText += pageText + '\n';
  }
  return fullText;
};

export default function QuizCreator({
  userId,
  userName,
  onQuizCreated,
  quizToEdit = null,
  onCancelEdit,
  lang = 'ar'
}: QuizCreatorProps) {
  const t = translations[lang];
  const isAr = lang === 'ar';
  const [activeMode, setActiveMode] = React.useState<'manual' | 'ocr' | 'ai' | 'paste'>('manual');
  
  // Quiz information
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [creatorName, setCreatorName] = React.useState(userName || 'صانع غامض');
  const [timeLimit, setTimeLimit] = React.useState<number>(0);
  const [questions, setQuestions] = React.useState<Question[]>([
    {
      id: 'q-initial-0',
      type: 'mcq',
      text: '',
      options: ['', '', '', ''],
      correctIndex: 0,
      explanation: ''
    }
  ]);

  // Pasted Text States
  const [pastedText, setPastedText] = React.useState('');
  const [pasteCount, setPasteCount] = React.useState(5);
  const [isGeneratingPaste, setIsGeneratingPaste] = React.useState(false);
  const [pasteError, setPasteError] = React.useState<string | null>(null);

  // Image Upload / OCR / PDF States
  const [uploadedFile, setUploadedFile] = React.useState<File | null>(null);
  const [uploadedFilePreview, setUploadedFilePreview] = React.useState<string | null>(null);
  const [fileType, setFileType] = React.useState<'image' | 'pdf' | null>(null);
  const [pdfCount, setPdfCount] = React.useState(5);
  
  const [isProcessingOcr, setIsProcessingOcr] = React.useState(false);
  const [ocrError, setOcrError] = React.useState<string | null>(null);

  // AI Prompt/Topic state
  const [aiTopic, setAiTopic] = React.useState('');
  const [aiCount, setAiCount] = React.useState(5);
  const [isGeneratingAi, setIsGeneratingAi] = React.useState(false);
  const [aiError, setAiError] = React.useState<string | null>(null);

  // Saving state
  const [isSaving, setIsSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  // Drag over states for file uploads
  const [dragActive, setDragActive] = React.useState(false);

  // Load quizToEdit if edited
  React.useEffect(() => {
    if (quizToEdit) {
      setTitle(quizToEdit.title || '');
      setDescription(quizToEdit.description || '');
      setTimeLimit(quizToEdit.timeLimit || 0);
      setCreatorName(quizToEdit.creatorName || userName);
      if (quizToEdit.questions && Array.isArray(quizToEdit.questions)) {
        setQuestions(quizToEdit.questions);
      }
      setActiveMode('manual');
    }
  }, [quizToEdit, userName]);

  // Image base64 conversion helper
  const convertToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (error) => reject(error);
    });
  };

  // Drag and drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      processSelectedFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      processSelectedFile(file);
    }
  };

  const processSelectedFile = (file: File) => {
    setOcrError(null);
    setUploadedFile(file);
    if (file.type.startsWith('image/')) {
      setFileType('image');
      setUploadedFilePreview(URL.createObjectURL(file));
    } else if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
      setFileType('pdf');
      setUploadedFilePreview(null);
    } else {
      setOcrError('عذراً، يرجى إدراج ملف صورة أو مستند PDF فقط.');
      setUploadedFile(null);
      setFileType(null);
    }
  };

  // Call OCR & PDF backend extraction
  const handleProcessDocument = async () => {
    if (!uploadedFile) return;
    setIsProcessingOcr(true);
    setOcrError(null);

    try {
      if (fileType === 'pdf') {
        // PDF client-side text extractor then backend generator
        const rawText = await extractTextFromPdf(uploadedFile);
        if (!rawText.trim()) {
          throw new Error('لم نتمكن من العثور على نصوص قابلة للقراءة داخل ملف الـ PDF المدرج.');
        }

        const res = await fetch(getApiUrl('/api/generate-from-pdf-text'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: rawText,
            amount: pdfCount
          })
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'فشلت معالجة ملف الـ PDF بالذكاء الاصطناعي.');
        }

        // Populate Manual list from generated results
        setTitle(data.title || 'اختبار مأخوذ من PDF');
        setDescription(data.description || 'تم استخلاصه وصياغته تلقائياً بالذكاء الاصطناعي من ملف دراسي.');
        if (data.questions && Array.isArray(data.questions)) {
          setQuestions(
            data.questions.map((q: any, i: number) => {
              const isEnglish = !/[\u0600-\u06FF]/.test(q.text || '');
              return {
                id: `q-pdf-${i}-${Date.now()}`,
                type: q.type === 'tf' ? 'tf' : q.type === 'essay' ? 'essay' : 'mcq',
                text: q.text || '',
                options: q.type === 'tf' 
                  ? (q.options && q.options.length === 2 && q.options[0].trim() ? q.options : (isEnglish ? ['True', 'False'] : ['صح', 'خطأ']))
                  : q.type === 'essay' ? [] : (q.options || ['', '', '', '']),
                correctIndex: typeof q.correctIndex === 'number' ? q.correctIndex : 0,
                correctAnswer: q.correctAnswer || '',
                explanation: q.explanation || ''
              };
            })
          );
        }

      } else {
        // Image OCR
        const base64Str = await convertToBase64(uploadedFile);
        const res = await fetch(getApiUrl('/api/ocr'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            image: base64Str,
            mimeType: uploadedFile.type
          })
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'فشلت معالجة الصورة بالذكاء الاصطناعي.');
        }

        // Populate Manual list from OCR result
        setTitle(data.title || '');
        setDescription(data.description || '');
        if (data.questions && Array.isArray(data.questions)) {
          setQuestions(
            data.questions.map((q: any, i: number) => {
              const isEnglish = !/[\u0600-\u06FF]/.test(q.text || '');
              return {
                id: `q-ocr-${i}-${Date.now()}`,
                type: q.type === 'tf' ? 'tf' : q.type === 'essay' ? 'essay' : 'mcq',
                text: q.text || '',
                options: q.type === 'tf' 
                  ? (q.options && q.options.length === 2 && q.options[0].trim() ? q.options : (isEnglish ? ['True', 'False'] : ['صح', 'خطأ']))
                  : q.type === 'essay' ? [] : (q.options || ['', '', '', '']),
                correctIndex: typeof q.correctIndex === 'number' ? q.correctIndex : 0,
                correctAnswer: q.correctAnswer || '',
                explanation: q.explanation || ''
              };
            })
          );
        }
      }

      setActiveMode('manual'); // Switch to editor to refine
      setUploadedFile(null);
      setUploadedFilePreview(null);
      setFileType(null);
    } catch (err: any) {
      console.error(err);
      setOcrError(err.message || 'عذراً، حدث خطأ أثناء قراءة المستند بالذكاء الاصطناعي.');
    } finally {
      setIsProcessingOcr(false);
    }
  };

  // Call AI generative backend
  const handleGenerateAiQuiz = async () => {
    if (!aiTopic.trim()) {
      setAiError('يرجى تحديد موضوع الاختبار لتوليد الأسئلة.');
      return;
    }
    setIsGeneratingAi(true);
    setAiError(null);

    try {
      const res = await fetch(getApiUrl('/api/generate-ai-quiz'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: aiTopic.trim(),
          amount: aiCount
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'عذراً، فشل توليد الأسئلة تلقائياً.');
      }

      setTitle(data.title || '');
      setDescription(data.description || '');
      if (data.questions && Array.isArray(data.questions)) {
        setQuestions(
          data.questions.map((q: any, i: number) => {
            const isEnglish = !/[\u0600-\u06FF]/.test(q.text || '');
            return {
              id: `q-ai-${i}-${Date.now()}`,
              type: q.type === 'tf' ? 'tf' : q.type === 'essay' ? 'essay' : 'mcq',
              text: q.text || '',
              options: q.type === 'tf' 
                ? (q.options && q.options.length === 2 && q.options[0].trim() ? q.options : (isEnglish ? ['True', 'False'] : ['صح', 'خطأ']))
                : q.type === 'essay' ? [] : (q.options || ['', '', '', '']),
              correctIndex: typeof q.correctIndex === 'number' ? q.correctIndex : 0,
              correctAnswer: q.correctAnswer || '',
              explanation: q.explanation || ''
            };
          })
        );
      }

      setActiveMode('manual'); // Switch to editor
      setAiTopic('');
    } catch (err: any) {
      console.error(err);
      setAiError(err.message || 'عذراً، حدث خطأ في محرك Gemini.');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  // Generate quiz from pasted textbook / PDF raw text content
  const handleGenerateFromPastedText = async () => {
    if (!pastedText.trim()) {
      setPasteError('يرجى لصق نصوص دراسية أو فقرات من الملف أولاً.');
      return;
    }
    setIsGeneratingPaste(true);
    setPasteError(null);

    try {
      const res = await fetch(getApiUrl('/api/generate-from-pdf-text'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: pastedText.trim(),
          amount: pasteCount
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'عذراً، فشل استخلاص الأسئلة من النص المنسوخ.');
      }

      setTitle(data.title || 'اختبار من نصوص منسوخة');
      setDescription(data.description || 'تم استخلاصه وصياغته تلقائياً بالذكاء الاصطناعي من محتوى علمي منسوخ.');
      if (data.questions && Array.isArray(data.questions)) {
        setQuestions(
          data.questions.map((q: any, i: number) => {
            const isEnglish = !/[\u0600-\u06FF]/.test(q.text || '');
            return {
              id: `q-paste-${i}-${Date.now()}`,
              type: q.type === 'tf' ? 'tf' : q.type === 'essay' ? 'essay' : 'mcq',
              text: q.text || '',
              options: q.type === 'tf' 
                ? (q.options && q.options.length === 2 && q.options[0].trim() ? q.options : (isEnglish ? ['True', 'False'] : ['صح', 'خطأ']))
                : q.type === 'essay' ? [] : (q.options || ['', '', '', '']),
              correctIndex: typeof q.correctIndex === 'number' ? q.correctIndex : 0,
              correctAnswer: q.correctAnswer || '',
              explanation: q.explanation || ''
            };
          })
        );
      }

      setActiveMode('manual'); // Switch to editor
      setPastedText('');
    } catch (err: any) {
      console.error(err);
      setPasteError(err.message || 'عذراً، حدث خطأ أثناء معالجة النص بالذكاء الاصطناعي.');
    } finally {
      setIsGeneratingPaste(false);
    }
  };

  // Question manipulation helpers
  const handleAddQuestion = () => {
    setQuestions([
      ...questions,
      {
        id: `q-manual-${questions.length}-${Date.now()}`,
        type: 'mcq',
        text: '',
        options: ['', '', '', ''],
        correctIndex: 0,
        explanation: ''
      }
    ]);
  };

  const handleDeleteQuestion = (index: number) => {
    if (questions.length === 1) return;
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const handleQuestionChange = (index: number, updated: Partial<Question>) => {
    const next = [...questions];
    next[index] = { ...next[index], ...updated } as Question;
    setQuestions(next);
  };

  const handleOptionChange = (qIndex: number, optIndex: number, val: string) => {
    const next = [...questions];
    const q = next[qIndex];
    const opts = [...q.options];
    opts[optIndex] = val;
    next[qIndex] = { ...q, options: opts };
    setQuestions(next);
  };

  // Publish or Update Quiz in database
  const handlePublishQuiz = async () => {
    if (!title.trim()) {
      setSaveError('يرجى تحديد عنوان جذاب للاختبار.');
      return;
    }

    const invalidQuestion = questions.some(q => !q.text.trim());
    if (invalidQuestion) {
      setSaveError('يرجى التأكد من كتابة نص الأسئلة بالكامل.');
      return;
    }

    setIsSaving(true);
    setSaveError(null);

    try {
      const sanitizedQuestions = questions.map((q, index) => ({
        id: q.id || `q-${index}-${Date.now()}`,
        type: q.type || 'mcq',
        text: q.text.trim(),
        options: q.type === 'tf' ? ['صح', 'خطأ'] : q.options,
        correctIndex: typeof q.correctIndex === 'number' ? q.correctIndex : 0,
        explanation: q.explanation || ''
      }));

      if (quizToEdit) {
        // Update Firestore database
        await updateQuiz(quizToEdit.id, {
          title: title.trim(),
          description: description.trim(),
          creatorId: quizToEdit.creatorId,
          creatorName: creatorName.trim(),
          questions: sanitizedQuestions,
          timeLimit: timeLimit
        });
      } else {
        // Create new quiz in Firestore
        await createQuiz({
          title: title.trim(),
          description: description.trim(),
          creatorId: userId,
          creatorName: creatorName.trim(),
          questions: sanitizedQuestions,
          timeLimit: timeLimit
        });
      }

      // Reset values
      setTitle('');
      setDescription('');
      setTimeLimit(0);
      setQuestions([
        {
          id: 'q-initial-0',
          type: 'mcq',
          text: '',
          options: ['', '', '', ''],
          correctIndex: 0,
          explanation: ''
        }
      ]);
      
      onQuizCreated();
    } catch (err: any) {
      console.error(err);
      setSaveError(err.message || 'عذراً، فشل حفظ أو تحديث الاختبار في قاعدة البيانات.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-16 animate-fade-in text-right" dir="rtl">
      
      {/* Visual Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-slate-800 dark:text-slate-100">
            {quizToEdit ? 'تعديل وتحديث الاختبار الحالي' : 'استوديو صياغة الأسئلة والاختبارات'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {quizToEdit ? 'قم بتنقيح بيانات الأسئلة وخيارات الحل بدقة تامة ثم احفظ التعديلات.' : 'اختر طريقتك المفضلة لبدء صياغة اختبار حديث ومشاركته فوراً مع شبكتك العلمية.'}
          </p>
        </div>

        {quizToEdit && onCancelEdit && (
          <button
            onClick={onCancelEdit}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 turn-on-rtl-flip" />
            <span>إلغاء التعديل</span>
          </button>
        )}
      </div>

      {!quizToEdit && (
        /* Creation Mode Select Toggles */
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200/50 dark:border-slate-700/60 font-medium">
          <button
            onClick={() => setActiveMode('manual')}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs transition-all cursor-pointer ${
              activeMode === 'manual'
                ? 'bg-white dark:bg-slate-700 text-primary shadow-sm font-bold'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 font-semibold'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>كتابة يدوية وتنسيق تقليدي</span>
          </button>

          <button
            id="tab-btn-ocr"
            onClick={() => setActiveMode('ocr')}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs transition-all cursor-pointer ${
              activeMode === 'ocr'
                ? 'bg-white dark:bg-slate-700 text-primary shadow-sm font-bold'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 font-semibold'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>صورة أو مستند PDF بالـ AI</span>
          </button>

          <button
            onClick={() => setActiveMode('paste')}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs transition-all cursor-pointer ${
              activeMode === 'paste'
                ? 'bg-white dark:bg-slate-700 text-primary shadow-sm font-bold'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 font-semibold'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>نسخ ولصق نصوص الكتب والـ PDF</span>
          </button>

          <button
            onClick={() => setActiveMode('ai')}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs transition-all cursor-pointer ${
              activeMode === 'ai'
                ? 'bg-white dark:bg-slate-700 text-primary shadow-sm font-bold'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 font-semibold'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>توليد تلقائي عن أي موضوع</span>
          </button>
        </div>
      )}

      {/* UI Panels for different creation modes */}
      <AnimatePresence mode="wait">
        
        {/* Panel 1: AI Prompt / Generating عن أي موضوع */}
        {activeMode === 'ai' && !quizToEdit && (
          <motion.div
            key="ai-panel"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-800 p-6 sm:p-8 rounded-3xl shadow-sm space-y-6"
          >
            <div className="flex items-start gap-4">
              <div className="p-3 bg-violet-50 dark:bg-slate-700 rounded-2xl text-violet-600 dark:text-violet-300">
                <Wand2 className="w-6 h-6 animate-pulse" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display font-bold text-lg text-slate-800 dark:text-slate-100">توليد اختبار فوري بذكاء Gemini التوليدي</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  اكتب أي موضوع ترغب في إنشاء أسئلة حوله وسيقوم محرك الذكاء الاصطناعي بصياغتها وحفظها في المسودة لتراجعها وتعدلها قبل النشر النهائي.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">الموضوع التعليمي المستهدف:</label>
                <input
                  type="text"
                  placeholder="مثال: لغات البرمجة الحديثة، أساسيات الكيمياء، الحرب العالمية الثانية..."
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-4 py-3 rounded-2xl outline-none text-sm text-slate-800 dark:text-slate-100 focus:border-primary transition-all font-medium text-right"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">عدد الأسئلة المطلوبة:</label>
                <select
                  value={aiCount}
                  onChange={(e) => setAiCount(parseInt(e.target.value))}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-4 py-3 rounded-2xl outline-none text-sm text-slate-800 dark:text-slate-100 focus:border-primary transition-all font-semibold cursor-pointer text-right"
                >
                  <option value={3}>3 أسئلة سريعة</option>
                  <option value={5}>5 أسئلة قياسية</option>
                  <option value={10}>10 أسئلة متكاملة</option>
                  <option value={20}>20 سؤالاً مكثفاً</option>
                  <option value={50}>50 سؤالاً للمراجعة</option>
                  <option value={100}>100 سؤال شامل</option>
                  <option value={200}>200 سؤال للاختبار التجريبي</option>
                  <option value={300}>300 سؤال بنك أسئلة</option>
                  <option value={500}>500 سؤال الحد الأقصى للمستندات الكبيرة</option>
                </select>
              </div>
            </div>

            {aiError && (
              <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 text-xs font-medium">
                {aiError}
              </div>
            )}

            <button
              onClick={handleGenerateAiQuiz}
              disabled={isGeneratingAi}
              className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-primary hover:bg-primary-hover text-white font-bold transition-all disabled:opacity-50 cursor-pointer"
            >
              {isGeneratingAi ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>جاري الصياغة والتحليل عبر Gemini...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>توليد الأسئلة فوراً</span>
                </>
              )}
            </button>
          </motion.div>
        )}

        {/* Panel 2: Pasted Text / PDF Text Paste */}
        {activeMode === 'paste' && !quizToEdit && (
          <motion.div
            key="paste-panel"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-800 p-6 sm:p-8 rounded-3xl shadow-sm space-y-6"
          >
            <div className="flex items-start gap-4" dir="rtl">
              <div className="p-3 bg-amber-50 dark:bg-slate-700 rounded-2xl text-amber-600 dark:text-amber-300">
                <FileText className="w-6 h-6 text-primary" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display font-bold text-lg text-slate-800 dark:text-slate-100">تحويل النصوص المنسوخة (كتب ومستندات PDF) إلى اختبار جاهز</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  انسخ المادة العلمية أو الصفحات التي قمت بنسخها من ملفات الـ PDF أو المحاضرات والكتب، ثم الصقها هنا مباشرة. سيقوم ذكاء Gemini بصياغة أسئلة اختبار دقيقة فوراً وبنفس لغة الفقرات المرفقة تماماً.
                </p>
              </div>
            </div>

            <div className="space-y-1.5 pt-2">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">الصق محتوى الفقرات أو نصوص ملف الـ PDF هنا:</label>
              <textarea
                rows={8}
                placeholder="مثال:
Chapter 1: Fundamentals of Computing
A computer is a digital electronic machine...
أو الصق باللغة العربية، وسيتم الحفاظ على لغة الأسئلة دون ترجمة إجبارية..."
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-4 py-3 rounded-2xl outline-none text-sm text-slate-800 dark:text-slate-100 focus:border-primary transition-all font-medium text-right"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">عدد الأسئلة المطلوبة:</label>
                <select
                  value={pasteCount}
                  onChange={(e) => setPasteCount(parseInt(e.target.value))}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-4 py-3 rounded-2xl outline-none text-sm text-slate-800 dark:text-slate-100 focus:border-primary transition-all font-semibold cursor-pointer text-right"
                >
                  <option value={0}>✨ تحديد تلقائي بذكاء الآلة (اقرأ واستخرج كل الأسئلة المتاحة)</option>
                  <option value={3}>3 أسئلة سريعة</option>
                  <option value={5}>5 أسئلة قياسية</option>
                  <option value={10}>10 أسئلة متكاملة</option>
                  <option value={20}>20 سؤالاً مكثفاً</option>
                  <option value={50}>50 سؤالاً للمراجعة</option>
                  <option value={100}>100 سؤال شامل</option>
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleGenerateFromPastedText}
                  disabled={isGeneratingPaste || !pastedText.trim()}
                  className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-primary hover:bg-primary-hover text-white font-bold transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isGeneratingPaste ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>جاري القراءة بذكاء الشفق القطبي وصياغة الأسئلة...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" />
                      <span>تحويل النصوص إلى اختبار جاهز</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {pasteError && (
              <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 text-xs font-medium">
                {pasteError}
              </div>
            )}
          </motion.div>
        )}

        {/* Panel 2: Image OCR & PDF Upload */}
        {activeMode === 'ocr' && !quizToEdit && (
          <motion.div
            key="ocr-panel"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-800 p-6 sm:p-8 rounded-3xl shadow-sm space-y-6"
          >
            <div className="flex items-start gap-4">
              <div className="p-3 bg-amber-50 dark:bg-slate-700 rounded-2xl text-amber-600 dark:text-amber-300">
                <Camera className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display font-bold text-lg text-slate-800 dark:text-slate-100">استخراج الأسئلة من صورة أو ملف كورس PDF دراسي</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  هل لديك صورة لورقة امتحان أو كشكول دراسي، أو كتاب الكتروني بصيغة PDF؟ ارفعها هنا، وسيقوم ذكاء Gemini الاصطناعي بقراءة واستخلاص كامل الأسئلة لتسوية مسوداتها فوراً.
                </p>
              </div>
            </div>

            {/* Drag and Drop Zone */}
            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              className={`relative border-2 border-dashed rounded-3xl p-8 text-center transition-all ${
                dragActive
                  ? 'border-primary bg-primary/10'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40 hover:bg-slate-100/50'
              }`}
            >
              <input
                type="file"
                id="document-upload-input"
                accept="image/*, application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />

              <label htmlFor="document-upload-input" className="cursor-pointer space-y-3 block">
                {uploadedFile ? (
                  <div className="space-y-4">
                    {fileType === 'image' && uploadedFilePreview ? (
                      <img
                        src={uploadedFilePreview}
                        alt="Preview"
                        className="max-h-48 mx-auto rounded-xl object-contain shadow-md"
                      />
                    ) : (
                      <div className="w-20 h-20 bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-800 shadow-xs rounded-3xl flex items-center justify-center mx-auto text-red-500">
                        <FileText className="w-10 h-10" />
                      </div>
                    )}
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-300">{uploadedFile.name}</p>
                      <p className="text-xs text-slate-400">{(uploadedFile.size / (1024 * 1024)).toFixed(2)} MB • اضغط مجدداً لاستبدال المستند</p>
                    </div>
                  </div>
                ) : (
                  <div className="py-6 space-y-3">
                    <div className="w-14 h-14 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 shadow-xs rounded-full flex items-center justify-center mx-auto text-slate-400">
                      <FileText className="w-6 h-6 text-primary" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-slate-755 dark:text-slate-300">اسحب صورة الامتحان أو ملف الـ PDF وألقه هنا</p>
                      <p className="text-xs text-slate-400 font-medium font-sans">يدعم صيغ JPG, PNG أو ملفات PDF الأكاديمية متعددة الصفحات</p>
                    </div>
                  </div>
                )}
              </label>
            </div>

            {ocrError && (
              <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 text-xs font-medium">
                {ocrError}
              </div>
            )}

            {uploadedFile && fileType === 'pdf' && (
              <div className="space-y-1.5 p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/60 rounded-2xl text-right">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">عدد الأسئلة المطلوب استخراجها من ملف الـ PDF الدراسي:</label>
                <select
                  value={pdfCount}
                  onChange={(e) => setPdfCount(parseInt(e.target.value))}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 px-4 py-2.5 rounded-xl outline-none text-xs text-slate-800 dark:text-slate-100 focus:border-primary transition-all font-semibold cursor-pointer text-right"
                >
                  <option value={0}>✨ تحديد تلقائي بذكاء الآلة (اقرأ واستخرج كل الأسئلة المتاحة)</option>
                  <option value={3}>3 أسئلة سريعة</option>
                  <option value={5}>5 أسئلة قياسية</option>
                  <option value={10}>10 أسئلة متكاملة</option>
                  <option value={20}>20 سؤالاً مكثفاً</option>
                  <option value={50}>50 سؤالاً للمراجعة</option>
                  <option value={100}>100 سؤال شامل</option>
                </select>
              </div>
            )}

            {uploadedFile && (
              <button
                onClick={handleProcessDocument}
                disabled={isProcessingOcr}
                className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-primary hover:bg-primary-hover text-white font-bold transition-all disabled:opacity-50 cursor-pointer"
              >
                {isProcessingOcr ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>جاري القراءة بذكاء الشفق القطبي واستخراج المسائل...</span>
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4" />
                    <span>ابدأ معالجة واستخراج الأسئلة فوراً عبر Gemini</span>
                  </>
                )}
              </button>
            )}
          </motion.div>
        )}

        {/* Panel 3: Manual Editor/Verifier Form (Active edit modes) */}
        {activeMode === 'manual' && (
          <motion.div
            key="manual-panel"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="space-y-8"
          >
            {/* Meta-Info Card */}
            <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-800 p-6 sm:p-8 rounded-3xl shadow-sm space-y-5">
              <h3 className="font-display font-bold text-lg text-slate-800 dark:text-slate-100">بيانات وتفاصيل مسودة الاختبار الحالية</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5 col-span-2">
                  <label className="text-xs font-bold text-slate-500 dark:text-slate-400">عنوان الاختبار:</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: أسئلة مراجعة الجغرافيا للصف الثالث الثانوي..."
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-4 py-3 rounded-2xl outline-none text-sm text-slate-800 dark:text-slate-100 focus:border-primary transition-all font-semibold text-right"
                  />
                </div>

                <div className="space-y-1.5 col-span-2">
                  <label className="text-xs font-bold text-slate-500 dark:text-slate-400">وصف موجز للممتحَنين (اختياري):</label>
                  <textarea
                    placeholder="مثال: يركّز هذا الاختبار على التضاريس والخرائط والمناخ والمسائل التطبيقية المرتبطة بالاستشعار عن بعد..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={2}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-4 py-3 rounded-2xl outline-none text-sm text-slate-800 dark:text-slate-100 focus:border-primary transition-all text-right"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 dark:text-slate-400">اسم الكاتب أو الأستاذ الناشر:</label>
                  <input
                    type="text"
                    value={creatorName}
                    onChange={(e) => setCreatorName(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-4 py-3 rounded-2xl outline-none text-xs text-slate-700 dark:text-slate-100 focus:border-primary transition-all font-semibold text-right"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1 justify-start">
                    <Clock className="w-3.5 h-3.5 text-primary" />
                    <span>تحديد وقت محدد للاختبار (Timer):</span>
                  </label>
                  <select
                    value={timeLimit}
                    onChange={(e) => setTimeLimit(parseInt(e.target.value))}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-4 py-3 rounded-2xl outline-none text-xs text-slate-755 dark:text-slate-100 focus:border-primary transition-all font-semibold cursor-pointer text-right"
                  >
                    <option value={0}>بدون وقت محدد (مفتوح)</option>
                    <option value={30}>30 ثانية</option>
                    <option value={60}>دقيقة واحدة (1:00)</option>
                    <option value={120}>دقيقتان (2:00)</option>
                    <option value={180}>3 دقائق (3:00)</option>
                    <option value={300}>5 دقائق (5:00)</option>
                    <option value={600}>10 دقائق (10:00)</option>
                    <option value={900}>15 دقيقة (15:00)</option>
                    <option value={1200}>20 دقيقة (20:00)</option>
                    <option value={1800}>30 دقيقة (30:00)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Questions list array */}
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-lg text-slate-800 dark:text-slate-100">الأسئلة المدرجة ({questions.length})</h3>
                <button
                  type="button"
                  onClick={handleAddQuestion}
                  className="flex items-center gap-1.5 text-xs text-primary bg-primary/10 hover:bg-primary/20 dark:bg-primary-dark/25 px-3 py-2 rounded-xl border border-primary/20 font-bold transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة سؤال جديد</span>
                </button>
              </div>

              {questions.map((question, qIdx) => (
                <div
                  key={question.id || qIdx}
                  className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-800 p-6 rounded-3xl shadow-xs space-y-5 relative"
                >
                  {/* Floating Number and Delete Control */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 bg-slate-50 dark:bg-slate-700/60 px-3 py-1 rounded-lg">السؤال {qIdx + 1}</span>
                    
                    <button
                      type="button"
                      disabled={questions.length === 1}
                      onClick={() => handleDeleteQuestion(qIdx)}
                      className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 disabled:opacity-30 transition-all cursor-pointer"
                      title="حذف هذا السؤال"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Question Fields Form */}
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                      
                      <div className="flex-1 space-y-1.5">
                        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">نص السؤال المباشر:</label>
                        <input
                          type="text"
                          required
                          placeholder="مثال: أي من المحيطات التالية هو الأكبر مساحة على كوكب الأرض؟"
                          value={question.text}
                          onChange={(e) => handleQuestionChange(qIdx, { text: e.target.value })}
                          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-4 py-3 rounded-2xl outline-none text-sm text-slate-850 dark:text-slate-100 focus:border-primary transition-all font-medium text-right"
                        />
                      </div>

                      <div className="space-y-1.5 font-sans">
                        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">نوع السؤال:</label>
                        <select
                          value={question.type}
                          onChange={(e) => {
                            const newType = e.target.value as 'mcq' | 'tf' | 'essay';
                            const newOptions = newType === 'tf' ? ['صح', 'خطأ'] : newType === 'essay' ? [] : ['', '', '', ''];
                            handleQuestionChange(qIdx, { 
                              type: newType, 
                              options: newOptions, 
                              correctIndex: 0,
                              correctAnswer: newType === 'essay' ? 'اكتب الإجابة النموذجية الموصى بها هنا للتقييم الذاتي...' : ''
                            });
                          }}
                          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-3 rounded-2xl outline-none text-xs text-slate-800 dark:text-slate-100 focus:border-primary transition-all font-medium cursor-pointer text-right"
                        >
                          <option value="mcq">اختيار من متعدد (MCQ)</option>
                          <option value="tf">صح أو خطأ (True / False)</option>
                          <option value="essay">سؤال مقالي إنشائي مفتوح (Essay)</option>
                        </select>
                      </div>

                    </div>

                    {/* Options Grid based on choice type */}
                    {question.type === 'mcq' ? (
                      <div className="space-y-3 font-sans">
                        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">الخيارات الأربعة (يرجى تحديد الخيار الصحيح بالضغط على الدائرة الاختيارية المقابلة له):</label>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" dir="rtl">
                          {question.options.map((option, optIdx) => (
                            <div key={optIdx} className="flex items-center gap-2 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-200/60 dark:border-slate-800">
                              <input
                                type="radio"
                                name={`correct-${question.id || qIdx}`}
                                checked={question.correctIndex === optIdx}
                                onChange={() => handleQuestionChange(qIdx, { correctIndex: optIdx })}
                                className="w-4 h-4 text-primary focus:ring-0 cursor-pointer"
                              />
                              <input
                                type="text"
                                placeholder={`الخيار ${optIdx + 1}`}
                                value={option}
                                onChange={(e) => handleOptionChange(qIdx, optIdx, e.target.value)}
                                className="w-full bg-transparent outline-none text-xs text-slate-800 dark:text-slate-200 text-right"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : question.type === 'tf' ? (
                      <div className="space-y-2 font-sans">
                        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">حدد الإجابة الصحيحة المقررة مسبقاً:</label>
                        <div className="flex gap-4">
                          {[
                            { label: 'صَح (True)', val: 0 },
                            { label: 'خطَأ (False)', val: 1 }
                          ].map((tfOpt) => (
                            <button
                              key={tfOpt.val}
                              type="button"
                              onClick={() => handleQuestionChange(qIdx, { correctIndex: tfOpt.val })}
                              className={`flex-1 py-3 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                                question.correctIndex === tfOpt.val
                                  ? 'border-primary bg-primary/10 dark:bg-primary-dark/25 text-primary dark:text-primary-light'
                                  : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {tfOpt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2 font-sans text-right">
                        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">الإجابة النموذجية أو خطة توزيع الدرجات المقترحة (للتقييم الذاتي في نهاية الاختبار):</label>
                        <textarea
                          placeholder="اكتب الحل الكلي أو البرهان أو الكلمات المفتاحية لمراجعتها لاحقاً عقب إنهاء الإجابة..."
                          value={question.correctAnswer || ''}
                          onChange={(e) => handleQuestionChange(qIdx, { correctAnswer: e.target.value })}
                          rows={3}
                          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/60 px-4 py-3 rounded-2xl outline-none text-xs text-slate-800 dark:text-slate-100 focus:border-primary transition-all text-right"
                        />
                      </div>
                    )}

                    {/* Explanations section */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">تفسير أو شرح مقتضب لتعزيز الإثراء التعليمي (اختياري):</label>
                      <input
                        type="text"
                        placeholder="مثال: يعتبر المحيط الهادئ هو الأكبر حجماً ومساحة، يليه المحيط الأطلسي."
                        value={question.explanation || ''}
                        onChange={(e) => handleQuestionChange(qIdx, { explanation: e.target.value })}
                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/60 px-4 py-2.5 rounded-xl outline-none text-xs text-slate-600 dark:text-slate-300 focus:border-primary transition-all text-right"
                      />
                    </div>

                  </div>
                </div>
              ))}
            </div>

            {saveError && (
              <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 text-xs font-medium">
                {saveError}
              </div>
            )}

            {/* Publishing Submit Controls */}
            <div className="flex items-center gap-3 justify-end pt-4">
              <button
                type="button"
                onClick={handleAddQuestion}
                className="px-5 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-all cursor-pointer"
              >
                إضافة سؤال آخر
              </button>

              <button
                type="button"
                onClick={handlePublishQuiz}
                disabled={isSaving}
                className="flex items-center gap-2 px-8 py-3.5 rounded-2xl bg-primary hover:bg-primary-hover text-white text-sm font-bold shadow-lg shadow-primary/30 transition-all disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>جاري الحفظ...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>{quizToEdit ? 'تحديث ونشر الاختبار' : 'نشر الاختبار لعامة الطلاب'}</span>
                  </>
                )}
              </button>
            </div>

          </motion.div>
        )}

      </AnimatePresence>

    </div>
  );
}
