import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Input from "../components/input";
import Button from "../components/Button";
import symbol from "../assets/symbol.svg";
import { loginAccount, saveAuthSession } from "../utils/auth.js";

export default function Login() {
    const location = useLocation();
    const navigate = useNavigate();
    const [form, setForm] = useState(() => ({
        identifier: location.state?.registeredUser?.email ?? "",
        password: "",
    }));
    const [errors, setErrors] = useState({});
    const [status, setStatus] = useState("idle");
    const [statusMessage, setStatusMessage] = useState("");

    function handleChange(e) {
        const { name, value } = e.target;
        setForm((currentForm) => ({ ...currentForm, [name]: value }));
        if (errors[name]) setErrors((currentErrors) => ({ ...currentErrors, [name]: "" }));
        if (status !== "idle") setStatus("idle");
        if (statusMessage) setStatusMessage("");
    }

    function validate() {
        const next = {};
        if (!form.identifier.trim()) {
            next.identifier = "Username or email is required";
        }
        if (form.password.length < 4) {
            next.password = "Password is required";
        }
        return next;
    }

    async function handleSubmit(e) {
        e.preventDefault();
        if (status === "submitting") return;

        const next = validate();
        setErrors(next);
        setStatusMessage("");
        if (Object.keys(next).length > 0) return;

        setStatus("submitting");
        try {
            const data = await loginAccount({
                identifier: form.identifier.trim().toLowerCase(),
                password: form.password,
            });

            saveAuthSession({
                token: data.token,
                user: data.user,
            });

            setStatus("success");
            const destination =
                data.user?.role === "admin" || data.user?.role === "subadmin" ? "/admin" : "/home";
            navigate(destination, {
                replace: true,
                state: {
                    loginSuccess: true,
                    registeredUser: data.user,
                },
            });
        } catch (error) {
            if (error?.errors && typeof error.errors === "object") {
                setErrors((currentErrors) => ({ ...currentErrors, ...error.errors }));
            }
            setStatusMessage(error?.message || "Unable to sign in. Please try again.");
            setStatus("error");
        }
    }

    return (
        <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4 py-12">
            <div className="grid w-full max-w-5xl grid-cols-1 items-center gap-10 md:grid-cols-2 md:gap-16">
                <section className="flex flex-col items-center justify-center rounded-2xl bg-moss-50 px-8 py-12 text-center md:items-start md:text-left">
                    <img src={symbol} alt="UniBlog" className="mb-8 h-48 w-auto self-center" />
                    <h1 className="font-display text-3xl font-semibold" style={{ textAlign: "center", paddingLeft: "150px" }}>
                        UniBlog
                    </h1>
                    <p className="text-sm font-bold uppercase tracking-[0.18cm] text-moss-600">
                        Blog and File Sharing System
                    </p>
                </section>

                <div className="mx-auto w-full max-w-md">
                    <h1 className="font-display text-3xl font-semibold">Welcome</h1>
                    <p className="mt-2 text-sm text-ink/55">Sign in with your username or email</p>
                    <form onSubmit={handleSubmit} className="mt-8 space-y-4" noValidate>
                        <Input
                            label="Username or Email"
                            type="text"
                            name="identifier"
                            autoComplete="username"
                            placeholder="Enter your username or email"
                            value={form.identifier}
                            onChange={handleChange}
                            error={errors.identifier}
                        />
                        <Input
                            label="Password"
                            type="password"
                            name="password"
                            autoComplete="current-password"
                            placeholder="Enter your password"
                            value={form.password}
                            onChange={handleChange}
                            error={errors.password}
                        />
                        <div className="pt-1">
                            <Button type="submit" className="w-full" size="lg" loading={status === "submitting"}>
                                {status === "submitting" ? "Signing in..." : "Sign in"}
                            </Button>
                        </div>
                    </form>
                    {(status === "success" || status === "error") && (
                        <div
                            className={`mt-5 rounded-lg border px-4 py-3 text-sm ${
                                status === "error"
                                    ? "border-clay/30 bg-clay/10 text-clay"
                                    : "border-moss-100 bg-moss-50 text-moss-700"
                            }`}
                            role={status === "error" ? "alert" : "status"}
                        >
                            {status === "success" ? "Login successful." : statusMessage}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
