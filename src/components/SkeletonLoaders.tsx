import React from 'react';

export const SchoolCardSkeleton: React.FC = () => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex flex-col justify-between h-[230px] overflow-hidden relative">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-sky-300 via-indigo-300 to-emerald-300 opacity-50" />
      <div>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-sky-100/70 border border-sky-200/60 shrink-0 kit-skeleton" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-slate-200 rounded w-3/4 kit-skeleton" />
            <div className="h-3 bg-slate-100 rounded w-1/2 kit-skeleton" />
          </div>
        </div>
        <div className="mt-4 space-y-2">
          <div className="h-3 bg-slate-100 rounded w-full kit-skeleton" />
          <div className="h-3 bg-slate-100 rounded w-2/3 kit-skeleton" />
        </div>
      </div>
      <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
        <div className="h-3 bg-slate-200 rounded w-24 kit-skeleton" />
        <div className="h-9 bg-sky-100/70 border border-sky-200/50 rounded-xl w-32 kit-skeleton" />
      </div>
    </div>
  );
};

export const KitDetailSkeleton: React.FC = () => {
  return (
    <div className="space-y-4">
      <div className="h-6 bg-slate-200 rounded w-1/3 kit-skeleton" />
      <div className="h-4 bg-slate-100 rounded w-1/2 kit-skeleton" />
      <div className="space-y-3 pt-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200">
            <div className="h-4 bg-slate-200 rounded w-2/3 kit-skeleton" />
            <div className="h-4 bg-sky-100 rounded w-16 kit-skeleton" />
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminTableSkeleton: React.FC = () => {
  return (
    <div className="space-y-3">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-14 bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
          <div className="h-4 bg-slate-200 rounded w-28 kit-skeleton" />
          <div className="h-4 bg-slate-100 rounded w-40 kit-skeleton" />
          <div className="h-4 bg-slate-100 rounded w-24 kit-skeleton" />
          <div className="h-6 bg-sky-100 rounded-full w-20 border border-sky-200 kit-skeleton" />
        </div>
      ))}
    </div>
  );
};
