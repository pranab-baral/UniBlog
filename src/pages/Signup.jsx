import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../components/Button";
import Input from "../components/input";
import symbol from "../assets/symbol.svg";
import { registerAccount } from "../utils/auth";

export default function Signup() {
    const [form, setForm] = useState({
        fullName: "",
        email: "",
        password: "",
        confirmPassword: "",
    });
    const [errors, setErrors] = useState({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [feedback, setFeedback] = useState(null);

    function handleChange(e) {
        const { name, value } = e.target;
        setForm((currentForm) => ({ ...currentForm, [name]: value }));
        setErrors((currentErrors) => ({ ...currentErrors, [name]: "" }));
        if (feedback) setFeedback(null);
    }

    async function handleSubmit(e) {
        e.preventDefault();
        if (isSubmitting) return;

        const nextErrors = {};
        const trimmedName = form.fullName.trim();
        const normalizedEmail = form.email.trim().toLowerCase();

        if (!trimmedName) {
            nextErrors.fullName = "Enter your name";
        } else if (trimmedName.length < 2) {
            nextErrors.fullName = "Full name must be at least 2 characters";
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            nextErrors.email = "Enter a valid email address";
        }
        if (form.password.length < 8) {
            nextErrors.password = "Password must be at least 8 characters";
        }
        if (form.confirmPassword !== form.password) {
            nextErrors.confirmPassword = "Passwords do not match";
        }

        setErrors(nextErrors);
        setFeedback(null);
        if (Object.keys(nextErrors).length > 0) return;

        setIsSubmitting(true);
        try {
            const data = await registerAccount({
                fullName: trimmedName,
                email: normalizedEmail,
                password: form.password,
            });

            setForm({
                fullName: "",
                email: "",
                password: "",
                confirmPassword: "",
            });
            setErrors({});
            setFeedback({
                type: "success",
                message: data?.message || "Account registered successfully. You can now sign in.",
            });
        } catch (error) {
            if (error?.errors && typeof error.errors === "object") {
                setErrors((currentErrors) => ({ ...currentErrors, ...error.errors }));
            }
            if (error?.status === 409) {
                setErrors((currentErrors) => ({
                    ...currentErrors,
                    email: error.message || "Email is already registered",
                }));
            }
            setFeedback({
                type: "error",
                message: error?.message || "Unable to create account. Please try again.",
            });
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4 py-12">
            <div className="w-full max-w-md">
                <img src={symbol} alt="UniBlog" className="mb-8 h-12 w-auto" />
                <p className="text-xs font-bold uppercase tracking-[0.18cm] text-moss-600">
                    Blog and File Sharing System
                </p>
                <h1 className="mt-2 font-display text-3xl font-semibold">Create your account</h1>
                <p className="mt-2 text-sm text-ink/55">Join UniBlog to get started</p>

                <form onSubmit={handleSubmit} className="mt-8 space-y-4" noValidate>
                    <Input
                        label="Full name"
                        type="text"
                        name="fullName"
                        autoComplete="name"
                        placeholder="Enter your name"
                        value={form.fullName}
                        onChange={handleChange}
                        error={errors.fullName}
                    />
                    <Input
                        label="Email"
                        type="email"
                        name="email"
                        autoComplete="email"
                        placeholder="Enter your email"
                        value={form.email}
                        onChange={handleChange}
                        error={errors.email}
                    />
                    <Input
                        label="Password"
                        type="password"
                        name="password"
                        autoComplete="new-password"
                        placeholder="At least 8 characters"
                        value={form.password}
                        onChange={handleChange}
                        error={errors.password}
                    />
                    <Input
                        label="Confirm password"
                        type="password"
                        name="confirmPassword"
                        autoComplete="new-password"
                        placeholder="Enter your password again"
                        value={form.confirmPassword}
                        onChange={handleChange}
                        error={errors.confirmPassword}
                    />
                    <div className="pt-1">
                        <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
                            {isSubmitting ? "Creating account..." : "Create account"}
                        </Button>
                    </div>
                </form>

                {feedback && (
                    <div
                        className={`mt-5 rounded-lg border px-4 py-3 text-sm ${
                            feedback.type === "success"
                                ? "border-moss-100 bg-moss-50 text-moss-700"
                                : "border-clay/30 bg-clay/10 text-clay"
                        }`}
                        role={feedback.type === "error" ? "alert" : "status"}
                    >
                        {feedback.message}
                    </div>
                )}

                <p className="mt-6 text-center text-sm text-ink/55">
                    Already have an account?{" "}
                    <Link to="/login" className="font-semibold text-moss-700 hover:underline">
                        Sign in
                    </Link>
                </p>
            </div>
        </div>
    );
}
