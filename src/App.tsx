import "./App.css";
import { AuthProvider } from "./auth/AuthProvider";
import { LayoutModeProvider } from "./context/LayoutModeContext";
// import { TokenExpiryWarning } from "./components/TokenExpiryWarning";
import { PasswordPolicyProvider } from "./context/PasswordPolicyContext";
import { UIProvider } from "./context/Snackbar";
// import "./routes/Approutes";
import AppRoutes from "./routes/Approutes";

function App() {
  return (
    <PasswordPolicyProvider>
      <div className="!bg-gray-50 text-gray-900">
        <UIProvider>
          <AuthProvider>
            <LayoutModeProvider>
              <AppRoutes />
            </LayoutModeProvider>
            {/* Token expiry warning components */}
            {/* <TokenExpiryWarning 
              warningThreshold={60} // Show warning when 1 minute remaining
              checkInterval={5} // Check every 5 seconds
            /> */}
            {/* <TokenExpiryModal /> Optional: modal for critical expiry */}
          </AuthProvider>
        </UIProvider>
      </div>
    </PasswordPolicyProvider>
  );
}

export default App;
