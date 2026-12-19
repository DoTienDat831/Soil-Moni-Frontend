import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || "Unexpected rendering error" };
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="panel" style={{ padding: 24, margin: 16 }}>
          <h3 style={{ margin: "0 0 8px", color: "#8e2d27" }}>Đã xảy ra lỗi hiển thị / Rendering error</h3>
          <p style={{ margin: "0 0 14px", color: "#5c6f64", fontSize: 13 }}>{this.state.message}</p>
          <button
            type="button"
            className="login-submit"
            onClick={() => this.setState({ hasError: false, message: "" })}
          >
            Thử lại / Retry
          </button>
        </section>
      );
    }
    return this.props.children;
  }
}
