import { Camera, Loader2, Trash2, Upload, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage } from '../services/api.js';
import { uploadReceiptPhoto } from '../services/transactionService.js';
import {
  EXPENSE_CATEGORIES,
  getCurrencySymbol,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  getTodayDateInput,
} from '../utils/formatters.js';

const MAX_RECEIPT_DIMENSION = 1280;

function compressImageToDataUrl(source, width, height) {
  let targetWidth = width || 1024;
  let targetHeight = height || 768;

  if (targetWidth > MAX_RECEIPT_DIMENSION || targetHeight > MAX_RECEIPT_DIMENSION) {
    if (targetWidth >= targetHeight) {
      targetHeight = Math.round((targetHeight / targetWidth) * MAX_RECEIPT_DIMENSION);
      targetWidth = MAX_RECEIPT_DIMENSION;
    } else {
      targetWidth = Math.round((targetWidth / targetHeight) * MAX_RECEIPT_DIMENSION);
      targetHeight = MAX_RECEIPT_DIMENSION;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(source, 0, 0, targetWidth, targetHeight);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export default function TransactionModal({
  isOpen,
  initialData = null,
  defaultType = 'expense',
  lockType = false,
  isSubmitting = false,
  onClose,
  onSubmit,
}) {
  const { currency } = useAuth();
  const currencySymbol = getCurrencySymbol(currency);
  const isEditing = Boolean(initialData?.id);

  const [type, setType] = useState(defaultType);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState(getTodayDateInput());
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
  const [description, setDescription] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [formError, setFormError] = useState('');

  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [isUploadingReceipt, setIsUploadingReceipt] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const videoRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const fileInputRef = useRef(null);

  const stopCamera = useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraOpen(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }

    if (initialData) {
      const nextType = initialData.type || defaultType;
      setType(nextType);
      setTitle(initialData.title || '');
      setAmount(
        initialData.amount !== undefined ? String(initialData.amount) : ''
      );
      setCategory(
        initialData.category ||
          (nextType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0])
      );
      setDate(initialData.date || getTodayDateInput());
      setPaymentMethod(initialData.payment_method || PAYMENT_METHODS[0]);
      setDescription(initialData.description || '');
      setReceiptUrl(initialData.receipt_url || '');
    } else {
      setType(defaultType);
      setTitle('');
      setAmount('');
      setCategory(
        defaultType === 'income'
          ? INCOME_CATEGORIES[0]
          : EXPENSE_CATEGORIES[0]
      );
      setDate(getTodayDateInput());
      setPaymentMethod(PAYMENT_METHODS[0]);
      setDescription('');
      setReceiptUrl('');
    }
    setFormError('');
    setCameraError('');
    stopCamera();
  }, [isOpen, initialData, defaultType, stopCamera]);

  useEffect(() => {
    if (!isCameraOpen || !videoRef.current || !cameraStreamRef.current) return;
    const videoEl = videoRef.current;
    videoEl.srcObject = cameraStreamRef.current;
    videoEl.play().catch(() => {});
  }, [isCameraOpen]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape' && !isSubmitting && !isUploadingReceipt) {
        stopCamera();
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, isUploadingReceipt, onClose, stopCamera]);

  if (!isOpen) return null;

  const categories =
    type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  function handleTypeChange(nextType) {
    setType(nextType);
    const nextCategories =
      nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!nextCategories.includes(category)) {
      setCategory(nextCategories[0]);
    }
  }

  async function handleStartCamera() {
    setCameraError('');

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        'Live camera preview is not supported in this browser. Use Upload Photo instead.'
      );
      return;
    }

    setIsStartingCamera(true);
    try {
      stopCamera();
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
      cameraStreamRef.current = stream;
      setIsCameraOpen(true);
    } catch (err) {
      setCameraError(
        err?.name === 'NotAllowedError'
          ? 'Camera access was denied. Allow camera permissions or upload a receipt image.'
          : 'Unable to access device camera. You can upload a receipt photo instead.'
      );
    } finally {
      setIsStartingCamera(false);
    }
  }

  async function handleCapturePhoto() {
    const videoEl = videoRef.current;
    if (!videoEl || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) {
      setCameraError('Camera stream is still initializing. Please wait a moment.');
      return;
    }

    setCameraError('');
    setIsUploadingReceipt(true);
    try {
      const dataUrl = compressImageToDataUrl(
        videoEl,
        videoEl.videoWidth,
        videoEl.videoHeight
      );
      stopCamera();
      const response = await uploadReceiptPhoto(dataUrl);
      setReceiptUrl(response.receiptUrl || '');
    } catch (err) {
      setCameraError(
        getErrorMessage(err, 'Failed to save captured receipt photo.')
      );
    } finally {
      setIsUploadingReceipt(false);
    }
  }

  function handleFileSelected(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setCameraError('Please select a valid image file (JPEG, PNG, or WebP).');
      return;
    }

    setCameraError('');
    setIsUploadingReceipt(true);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        try {
          const dataUrl = compressImageToDataUrl(
            img,
            img.naturalWidth || img.width,
            img.naturalHeight || img.height
          );
          const response = await uploadReceiptPhoto(dataUrl);
          setReceiptUrl(response.receiptUrl || '');
        } catch (err) {
          setCameraError(
            getErrorMessage(err, 'Failed to upload receipt image.')
          );
        } finally {
          setIsUploadingReceipt(false);
        }
      };
      img.onerror = () => {
        setCameraError('Selected file could not be decoded as an image.');
        setIsUploadingReceipt(false);
      };
      img.src = String(reader.result || '');
    };
    reader.onerror = () => {
      setCameraError('Unable to read the selected image file.');
      setIsUploadingReceipt(false);
    };
    reader.readAsDataURL(file);
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    setFormError('');

    const trimmedTitle = title.trim();
    const numericAmount = Number(amount);

    if (!trimmedTitle) {
      setFormError('Please enter a transaction title.');
      return;
    }

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError('Please enter a valid positive amount greater than 0.');
      return;
    }

    if (!date) {
      setFormError('Please choose a transaction date.');
      return;
    }

    if (!category) {
      setFormError('Please select a category.');
      return;
    }

    if (!paymentMethod) {
      setFormError('Please select a payment method.');
      return;
    }

    try {
      await onSubmit({
        title: trimmedTitle,
        amount: Math.round(numericAmount * 100) / 100,
        type,
        category,
        date,
        payment_method: paymentMethod,
        description: description.trim(),
        receipt_url: receiptUrl.trim(),
      });
    } catch (err) {
      setFormError(
        err?.response?.data?.message ||
          err?.message ||
          'Unable to save transaction. Please try again.'
      );
    }
  }

  const modalTitle = isEditing
    ? `Edit ${type === 'income' ? 'Income' : 'Expense'}`
    : lockType
    ? `Add ${type === 'income' ? 'Income' : 'Expense'}`
    : 'Add Transaction';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/65 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 shadow-lg my-auto">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="tx-modal-title"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            {modalTitle}
          </h2>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            disabled={isSubmitting || isUploadingReceipt}
            aria-label="Close modal"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="mt-5 space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 px-3.5 py-2.5 text-sm text-red-800 dark:text-red-200"
            >
              {formError}
            </div>
          )}

          {!lockType && (
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Transaction Type
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => handleTypeChange('expense')}
                  className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                    type === 'expense'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  Expense
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeChange('income')}
                  className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                    type === 'income'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  Income
                </button>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="tx-title"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Title
            </label>
            <input
              id="tx-title"
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === 'income'
                  ? 'e.g., Monthly Salary, Client Invoice'
                  : 'e.g., Grocery Store, Electricity Bill'
              }
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="tx-amount"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Amount ({currencySymbol})
              </label>
              <input
                id="tx-amount"
                type="number"
                required
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono-tabular placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="tx-date"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono-tabular dark:[color-scheme:dark] focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="tx-category"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Category
              </label>
              <select
                id="tx-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="tx-payment"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Payment Method
              </label>
              <select
                id="tx-payment"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-description"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Description (Optional)
            </label>
            <textarea
              id="tx-description"
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add notes or reference details..."
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none resize-none"
            />
          </div>

          {/* Receipt Camera Capture & Upload */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Receipt Photo (Optional)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleStartCamera}
                  disabled={isStartingCamera || isUploadingReceipt || isSubmitting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/60 rounded-lg hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  {isStartingCamera ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                  <span>{receiptUrl ? 'Retake Photo' : 'Take Photo'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingReceipt || isSubmitting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileSelected}
                  className="hidden"
                />
              </div>
            </div>

            {cameraError && (
              <div
                role="alert"
                className="rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-3 py-2 text-xs text-amber-800 dark:text-amber-200"
              >
                {cameraError}
              </div>
            )}

            {isCameraOpen && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-950 overflow-hidden">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full max-h-56 object-cover bg-black"
                />
                <div className="p-3 bg-slate-900 border-t border-slate-800 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors"
                  >
                    Cancel Camera
                  </button>
                  <button
                    type="button"
                    onClick={handleCapturePhoto}
                    disabled={isUploadingReceipt}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-teal-600 hover:bg-teal-500 rounded-lg transition-colors disabled:opacity-50"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Capture Receipt</span>
                  </button>
                </div>
              </div>
            )}

            {isUploadingReceipt && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-3 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
                <span>Saving receipt image...</span>
              </div>
            )}

            {receiptUrl && !isCameraOpen && !isUploadingReceipt && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 flex items-center gap-3">
                <img
                  src={receiptUrl}
                  alt="Receipt preview"
                  className="w-16 h-16 rounded-lg object-cover border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Receipt photo attached
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular truncate mt-0.5">
                    {receiptUrl}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiptUrl('')}
                  aria-label="Remove receipt photo"
                  title="Remove receipt photo"
                  className="p-2 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              disabled={isSubmitting || isUploadingReceipt}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isUploadingReceipt}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {isSubmitting
                ? 'Saving...'
                : isEditing
                ? 'Save Changes'
                : `Add ${type === 'income' ? 'Income' : 'Expense'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
