import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Đã xảy ra lỗi không mong muốn.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-[#0D0B0A] p-6 text-[#F5F0E6]">
          <div className="max-w-md rounded-2xl border border-[#F5F0E6]/15 bg-[#14100E] p-8 text-center space-y-4">
            <h2 className="font-serif text-3xl text-[#F5F0E6]">
              Không gian cầu nguyện gặp sự cố
            </h2>
            <p className="text-xs leading-relaxed text-[#F5F0E6]/65">
              Vui lòng tải lại trang để kết nối lại với không gian 3D và cơ sở dữ liệu.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl border border-[#F59E0B]/50 bg-[#F59E0B]/20 px-5 py-2.5 text-xs font-medium text-[#F5F0E6] hover:bg-[#F59E0B]/30 cursor-pointer"
            >
              Tải lại / Reload
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
