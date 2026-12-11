import React from 'react';
import { Info, Ruler, X } from 'lucide-react';
import type { SizeOption } from '../../../types/shop';

interface SizeGuideModalProps {
  isOpen: boolean;
  sizes: SizeOption[];
  selectedSizeId: string;
  onSelectSize: (sizeId: string) => void;
  onClose: () => void;
}

export const SizeGuideModal: React.FC<SizeGuideModalProps> = ({
  isOpen,
  sizes,
  selectedSizeId,
  onSelectSize,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Dog neck measurement size guide"
    >
      <div className="bg-white rounded-3xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Ruler className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Neck Measurement &amp; Size Guide</h2>
              <p className="text-xs text-slate-500">
                Always measure your dog&apos;s neck rather than guessing from breed alone.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close size guide"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Step-by-Step Measuring Guide */}
          <div className="rounded-2xl bg-stone-50 border border-stone-200/80 p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              How to Measure Correctly
            </h3>
            <ol className="text-xs sm:text-sm text-slate-600 space-y-2 list-decimal list-inside">
              <li>
                Have your dog stand comfortably and use a <strong>soft measuring tape</strong>{' '}
                (or a ribbon measured against a ruler).
              </li>
              <li>
                Wrap the tape around the lower part of the neck where a collar or chain naturally
                rests.
              </li>
              <li>
                Apply the <strong>two-finger rule</strong>: slide two fingers comfortably between
                the tape and your dog&apos;s neck so the chain is never too tight.
              </li>
              <li>
                If your dog&apos;s measurement falls between two sizes, choose the{' '}
                <strong>next size up</strong> for comfortable fur movement.
              </li>
            </ol>
          </div>

          {/* Breed Disclaimer */}
          <div className="rounded-2xl bg-amber-50 border border-amber-200/80 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p>
              Individual dogs within the same breed can vary significantly in neck circumference
              and coat thickness. Please confirm your measured size before saving your design.
            </p>
          </div>

          {/* Size Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-bold">Size</th>
                  <th className="py-3 px-4 font-bold">Neck Range</th>
                  <th className="py-3 px-4 font-bold">Chain Length</th>
                  <th className="py-3 px-4 font-bold">Fit Guidance</th>
                  <th className="py-3 px-4 font-bold text-right">Select</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sizes.map((sz) => {
                  const isSelected = sz.id === selectedSizeId;
                  return (
                    <tr
                      key={sz.id}
                      className={isSelected ? 'bg-indigo-50/60' : 'hover:bg-slate-50/80'}
                    >
                      <td className="py-3 px-4 font-bold text-slate-900">{sz.label}</td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                        {sz.neck_min_cm && sz.neck_max_cm
                          ? `${sz.neck_min_cm}–${sz.neck_max_cm} cm`
                          : '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                        {sz.chain_length_cm ? `${sz.chain_length_cm} cm` : '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-500 text-xs">{sz.fit_guidance || '—'}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSize(sz.id);
                            onClose();
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-700'
                          }`}
                        >
                          {isSelected ? 'Selected' : `Choose ${sz.code}`}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
