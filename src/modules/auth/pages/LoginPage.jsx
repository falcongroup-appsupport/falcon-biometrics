import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import {
  Eye,
  EyeOff,
  Info,
  Lock,
  Moon,
  ScanFace,
  Sun,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/shared/auth/AuthContext";
import { homePathFor } from "@/shared/auth/roles";
import { useTheme } from "@/shared/theme/ThemeContext";
import { getErrorMessage } from "@/shared/api/apiUtils";
import { Button } from "@/shared/ui/Button";
import { cn } from "@/shared/utils/cn";

const schema = z.object({
  username: z.string().trim().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

/**
 * Brand mark. Put the Falcon Group logo at public/falcon-logo.png (or .svg — update LOGO_SRC)
 * and it's used automatically; until then a wordmark is shown.
 */
const LOGO_SRC = "/falcon-logo.png";

function BrandMark() {
  const [logoOk, setLogoOk] = useState(true);
  if (logoOk) {
    return (
      <img
        src={LOGO_SRC}
        alt="Falcon Group of Companies"
        className="h-10 w-auto"
        onError={() => setLogoOk(false)}
      />
    );
  }
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-10 place-items-center rounded-xl bg-brand-600 text-white shadow-lg shadow-brand-600/25">
        <ScanFace className="size-5" aria-hidden="true" />
      </span>
      <div className="leading-none">
        <p className="font-display text-lg font-bold tracking-[0.18em] text-white">
          FALCON
        </p>
        <p className="mt-1 text-[9px] font-semibold tracking-[0.14em] text-brand-600 uppercase">
          Group of Companies
        </p>
      </div>
    </div>
  );
}

/** Line-art: face scan frame, fingerprint and clock — attendance, drawn in the page's warm tint */
function Illustration({ className }) {
  return (
    <svg
      viewBox="0 0 560 230"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* phone */}
      <rect x="18" y="30" width="150" height="240" rx="22" />
      <path d="M72 46h42" />
      {/* scan corners */}
      <path d="M44 92v-18h18M124 74h18v18M142 168v18h-18M62 186H44v-18" />
      {/* face */}
      <circle cx="93" cy="118" r="26" />
      <path d="M58 186c4-22 18-34 35-34s31 12 35 34" />
      <path d="M84 113h.01M102 113h.01M86 126c4 4 10 4 14 0" />
      {/* scan line */}
      <path d="M38 130h110" strokeDasharray="4 7" />
      {/* fingerprint */}
      <g transform="translate(250 70)">
        <path d="M10 70c0-32 18-56 46-56s46 24 46 56" />
        <path d="M24 86c-2-8-2-14-2-20 0-22 14-38 34-38s34 16 34 38c0 14-2 26-6 38" />
        <path d="M38 112c-2-14-3-28-3-42 0-14 9-24 21-24s21 10 21 24c0 22-3 42-8 60" />
        <path d="M56 70c0 24-2 48-8 72" />
        <path d="M4 40C18 14 36 0 56 0s38 14 52 40" />
      </g>
      {/* clock */}
      <circle cx="470" cy="110" r="44" />
      <path d="M470 84v28l18 12" />
      <path d="M470 60v6M470 154v6M420 110h6M514 110h6" />
      {/* check */}
      <circle cx="210" cy="40" r="16" />
      <path d="M203 40l5 5 9-10" />
    </svg>
  );
}

function Field({ id, label, icon: Icon, error, right, children }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <label
          htmlFor={id}
          className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
        >
          {label}
        </label>
        {right}
      </div>
      <div
        className={cn(
          "group flex h-12 items-center gap-3 rounded-xl border bg-white px-3.5 transition-[border-color,box-shadow] dark:bg-zinc-900",
          "focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-600/12",
          error ? "border-red-500" : "border-zinc-200 dark:border-zinc-700",
        )}
      >
        <Icon
          className="size-4 shrink-0 text-zinc-400 group-focus-within:text-brand-600"
          aria-hidden="true"
        />
        {children}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

const inputCls =
  "h-full min-w-0 flex-1 bg-transparent text-[15px] text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-white dark:placeholder:text-zinc-500";

export default function LoginPage() {
  const { login } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { username: "", password: "" },
  });

  const onSubmit = async (values) => {
    try {
      const user = await login(values);
      toast.success(
        `Welcome back${user?.fullName ? `, ${user.fullName}` : ""}`,
      );
      const from = location.state?.from?.pathname;
      navigate(from && from !== "/login" ? from : homePathFor(user), {
        replace: true,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, "Invalid username or password"));
    }
  };

  return (
    <div className="relative min-h-full overflow-hidden bg-sidebar">
      {/* Soft brand glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -left-40 size-144 rounded-full bg-brand-600/20 blur-3xl"
      />
      {/* Big circle sweeping in from the right (desktop) */}
      <motion.div
        aria-hidden="true"
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="pointer-events-none absolute hidden rounded-full bg-surface lg:block"
        style={{
          width: "116vh",
          height: "116vh",
          left: "calc(85vw - 75vh)",
          top: "calc(88vh - 78vh)",
        }}
      />

      {/* Logo */}
      <div className="relative z-10 px-6 pt-8 sm:px-10 lg:px-16 lg:pt-10">
        <BrandMark />
      </div>

      <div className="relative z-10 grid min-h-[calc(100dvh-80px)] grid-cols-1 items-center gap-10 px-5 pb-20 sm:px-10 lg:grid-cols-2 lg:px-16">
        {/* Left: headline */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="hidden max-w-xl lg:block"
        >
          <h1 className="font-display text-6xl leading-[1.05] font-bold tracking-tight text-white xl:text-7xl">
            Face
            <br />
            Attendance
            <br />
            System
          </h1>
          <p className="mt-8 max-w-sm text-base leading-relaxed text-zinc-400">
            Track check-ins, approvals and working hours for every Falcon Group
            company from one place.
          </p>
        </motion.div>

        {/* Right: form */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="mx-auto w-full max-w-sm min-w-0 rounded-3xl bg-surface p-6 shadow-2xl shadow-black/40 sm:p-8 lg:mr-[10vw] lg:ml-auto lg:bg-transparent lg:p-0 lg:shadow-none"
        >
          <div className="mb-6 lg:hidden">
            <p className="font-mono text-[11px] tracking-widest text-brand-600 uppercase">
              Face Attendance System
            </p>
          </div>

          <h2 className="font-display text-3xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            Sign in
          </h2>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            Use the account your HR admin created for you.
          </p>

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="mt-8 space-y-5"
            noValidate
          >
            <Field
              id="username"
              label="Username"
              icon={User}
              error={errors.username?.message}
            >
              <input
                id="username"
                autoComplete="username"
                autoFocus
                placeholder="Enter your username"
                aria-invalid={!!errors.username}
                aria-describedby={
                  errors.username ? "username-error" : undefined
                }
                className={inputCls}
                {...register("username")}
              />
            </Field>

            <Field
              id="password"
              label="Password"
              icon={Lock}
              error={errors.password?.message}
              right={
                <button
                  type="button"
                  onClick={() => setShowHelp((s) => !s)}
                  className="text-sm font-medium text-brand-600 hover:text-brand-700 hover:underline"
                  aria-expanded={showHelp}
                >
                  Forgot password?
                </button>
              }
            >
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                aria-invalid={!!errors.password}
                aria-describedby={
                  errors.password ? "password-error" : undefined
                }
                className={inputCls}
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="rounded-md p-1 text-zinc-400 transition-colors hover:text-zinc-700 dark:hover:text-zinc-200"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </Field>

            {showHelp && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex gap-2 rounded-xl bg-surface-2 px-3.5 py-3 text-sm text-zinc-700 dark:text-zinc-300"
              >
                <Info
                  className="mt-0.5 size-4 shrink-0 text-brand-600"
                  aria-hidden="true"
                />
                Passwords are reset by your HR or system admin. Contact them and
                they’ll set a new one for you.
              </motion.p>
            )}

            <Button
              type="submit"
              size="lg"
              loading={isSubmitting}
              className="h-12 w-full justify-center rounded-xl text-[15px]"
            >
              Sign in
            </Button>
          </form>

          <p className="mt-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
            Need an account? Contact Admin.
          </p>
        </motion.div>
      </div>

      {/* Line-art illustration */}
      <Illustration className="pointer-events-none absolute bottom-0 left-0 hidden w-130 text-zinc-800 lg:block" />

      {/* Theme toggle */}
      <button
        type="button"
        onClick={toggle}
        className="fixed right-6 bottom-6 z-20 grid size-11 place-items-center rounded-full border border-zinc-200 bg-white text-zinc-600 shadow-sm transition-colors hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-white"
        aria-label={
          theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
        }
      >
        {theme === "dark" ? (
          <Sun className="size-5" />
        ) : (
          <Moon className="size-5" />
        )}
      </button>
    </div>
  );
}
