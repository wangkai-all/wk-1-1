import { cn } from '../lib/utils';

interface EmptyProps {
  message?: string;
  icon?: React.ReactNode;
}

export const Empty: React.FC<EmptyProps> = ({ message = '暂无数据', icon }) => {
  return (
    <div className={cn('flex h-full flex-col items-center justify-center gap-3 text-slate-500')}>
      {icon && <div className="text-4xl opacity-50">{icon}</div>}
      <div className="text-sm">{message}</div>
    </div>
  );
};

export default Empty;
