import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

/**
 * Keeps one broken route from blanking the whole storefront.
 *
 * A failure inside a lazily loaded page (support desk, admin panel, payment)
 * is caught here and shown as a recoverable message instead of an empty page.
 */
export default class IrenErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
    this.reset = this.reset.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // The browser console keeps the stack trace for the site owner.
    if (typeof console !== 'undefined' && typeof console.error === 'function') {
      console.error('Iren Belt route error:', error, info?.componentStack);
    }
  }

  reset() {
    this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="nx-container nx-page nx-error-state" role="alert">
        <span className="nx-empty-icon nx-error-icon"><AlertTriangle size={26} /></span>
        <h2>این بخش از فروشگاه بارگذاری نشد</h2>
        <p>خطایی در نمایش این صفحه رخ داد. لطفاً دوباره تلاش کنید؛ اگر مشکل ادامه داشت با پشتیبانی ایرن تماس بگیرید.</p>
        <button type="button" className="nx-button nx-button-dark" onClick={this.reset}>
          <RefreshCw size={16} /> تلاش دوباره
        </button>
      </div>
    );
  }
}
