import { A as Copy, C as Landmark, D as ExternalLink, E as Eye, F as createLucideIcon, I as require_client, L as require_react, M as Check, N as Building2, O as Earth, P as Bell, S as Play, T as Film, _ as Send, a as MediaImage, b as Radio, c as X, d as Upload, f as TrendingUp, g as ShieldAlert, i as VerifiedBadge, j as CircleCheck, k as CreditCard, l as Wallet, n as GooglePayPayoutModal, o as require_jsx_runtime, p as Trash2, s as ZETFLIX_LOGO_URL, t as ErrorBoundary, u as Users, v as Search, w as Image, x as QrCode, y as RefreshCw } from "./src-CAld8GgA.js";
import { n as Award, t as CircleX } from "./circle-x-DjAuXxQi.js";
import { n as LayoutDashboard, t as Video } from "./video-gwvuSpGr.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Activity = createLucideIcon("activity", [["path", {
	d: "M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2",
	key: "169zse"
}]]);
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Terminal = createLucideIcon("terminal", [["path", {
	d: "M12 19h8",
	key: "baeox8"
}], ["path", {
	d: "m4 17 6-6-6-6",
	key: "1yngyt"
}]]);
// src/AdminPanelApp.tsx
var import_client = require_client();
var import_react = require_react();
var import_jsx_runtime = require_jsx_runtime();
var MILESTONES = [
	{
		label: "All (0+)",
		threshold: 0
	},
	{
		label: "1K+",
		threshold: 1e3
	},
	{
		label: "10K+",
		threshold: 1e4
	},
	{
		label: "100K+",
		threshold: 1e5
	},
	{
		label: "1M+",
		threshold: 1e6
	},
	{
		label: "10M+",
		threshold: 1e7
	}
];
async function panelFetch(url, options = {}) {
	const headers = new Headers(options.headers);
	headers.set("X-Requested-With", "ZetFlix");
	if (!(options.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
	const res = await fetch(url, {
		...options,
		headers,
		credentials: "same-origin"
	});
	const data = await res.json().catch(() => ({}));
	if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
	return data;
}
function formatHandle(raw) {
	return `@${(raw || "").replace(/@+/g, "").trim() || "creator"}`;
}
function formatDateTime(iso) {
	try {
		return new Date(iso).toLocaleString(void 0, {
			dateStyle: "medium",
			timeStyle: "short"
		});
	} catch {
		return iso;
	}
}
function AdminPanelApp() {
	const [activeTab, setActiveTab] = (0, import_react.useState)("dashboard");
	const [overview, setOverview] = (0, import_react.useState)(null);
	const [loading, setLoading] = (0, import_react.useState)(true);
	const [refreshing, setRefreshing] = (0, import_react.useState)(false);
	const [toast, setToast] = (0, import_react.useState)(null);
	const [copiedUrl, setCopiedUrl] = (0, import_react.useState)(false);
	const [creatorSearch, setCreatorSearch] = (0, import_react.useState)("");
	const [milestoneFilter, setMilestoneFilter] = (0, import_react.useState)(0);
	const [contentFilter, setContentFilter] = (0, import_react.useState)("all");
	const [contentSearch, setContentSearch] = (0, import_react.useState)("");
	const [previewVideo, setPreviewVideo] = (0, import_react.useState)(null);
	const [busyVideoId, setBusyVideoId] = (0, import_react.useState)(null);
	const [approvalFilter, setApprovalFilter] = (0, import_react.useState)("pending");
	const [reviewNotes, setReviewNotes] = (0, import_react.useState)({});
	const [reviewingId, setReviewingId] = (0, import_react.useState)(null);
	const [lightboxUrl, setLightboxUrl] = (0, import_react.useState)(null);
	const [recipientName, setRecipientName] = (0, import_react.useState)("");
	const [upiId, setUpiId] = (0, import_react.useState)("");
	const [phoneNumber, setPhoneNumber] = (0, import_react.useState)("");
	const [qrCodeUrl, setQrCodeUrl] = (0, import_react.useState)("");
	const [uploadingQr, setUploadingQr] = (0, import_react.useState)(false);
	const [savingConfig, setSavingConfig] = (0, import_react.useState)(false);
	const [targetMode, setTargetMode] = (0, import_react.useState)("all");
	const [singleCreatorId, setSingleCreatorId] = (0, import_react.useState)("");
	const [notifMilestone, setNotifMilestone] = (0, import_react.useState)(1e3);
	const [notifTitle, setNotifTitle] = (0, import_react.useState)("");
	const [notifMessage, setNotifMessage] = (0, import_react.useState)("");
	const [sendingNotif, setSendingNotif] = (0, import_react.useState)(false);
	const [apiProbeResult, setApiProbeResult] = (0, import_react.useState)(null);
	const [probingApi, setProbingApi] = (0, import_react.useState)(false);
	const [payoutModalOpen, setPayoutModalOpen] = (0, import_react.useState)(false);
	const [processingPayouts, setProcessingPayouts] = (0, import_react.useState)(false);
	const showToast = (0, import_react.useCallback)((type, text) => {
		setToast({
			type,
			text
		});
	}, []);
	(0, import_react.useEffect)(() => {
		if (!toast) return;
		const t = setTimeout(() => setToast(null), 4e3);
		return () => clearTimeout(t);
	}, [toast]);
	const loadOverview = (0, import_react.useCallback)(async (manual = false) => {
		if (manual) setRefreshing(true);
		try {
			const data = await panelFetch("/api/admin/overview");
			setOverview(data);
			setRecipientName(data.paymentConfig.recipientName || "");
			setUpiId(data.paymentConfig.upiId || "");
			setPhoneNumber(data.paymentConfig.phoneNumber || "");
			setQrCodeUrl(data.paymentConfig.qrCodeUrl || "");
			setSingleCreatorId((prev) => prev && data.creators.some((c) => c.id === prev) ? prev : data.creators[0]?.id || "");
		} catch (err) {
			showToast("error", err instanceof Error ? err.message : "Could not load admin overview.");
		} finally {
			setLoading(false);
			setRefreshing(false);
		}
	}, [showToast]);
	(0, import_react.useEffect)(() => {
		loadOverview(false);
	}, [loadOverview]);
	const creators = overview?.creators ?? [];
	const videos = overview?.videos ?? [];
	const streams = overview?.streams ?? [];
	const requests = overview?.requests ?? [];
	const recentNotifications = overview?.recentNotifications ?? [];
	const pendingApprovals = (0, import_react.useMemo)(() => requests.filter((r) => r.status === "pending").length, [requests]);
	const totalViews = (0, import_react.useMemo)(() => videos.reduce((sum, v) => sum + v.views, 0), [videos]);
	const liveStreamsCount = (0, import_react.useMemo)(() => streams.filter((s) => s.isLive).length, [streams]);
	const filteredCreators = (0, import_react.useMemo)(() => {
		const q = creatorSearch.trim().toLowerCase().replace(/^@/, "");
		return creators.filter((c) => c.subscriberCount >= milestoneFilter).filter((c) => {
			if (!q) return true;
			return c.name.toLowerCase().includes(q) || c.handle.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || c.id.toLowerCase().includes(q);
		}).sort((a, b) => b.subscriberCount - a.subscriberCount || b.totalViews - a.totalViews);
	}, [
		creators,
		creatorSearch,
		milestoneFilter
	]);
	const filteredVideos = (0, import_react.useMemo)(() => {
		const q = contentSearch.trim().toLowerCase();
		return videos.filter((v) => {
			if (contentFilter === "videos" && v.isShort) return false;
			if (contentFilter === "shorts" && !v.isShort) return false;
			if (contentFilter === "copyrighted" && v.copyrightStatus !== "copyrighted") return false;
			if (!q) return true;
			return v.title.toLowerCase().includes(q) || v.channelName.toLowerCase().includes(q) || v.id.toLowerCase().includes(q);
		});
	}, [
		videos,
		contentFilter,
		contentSearch
	]);
	const filteredRequests = (0, import_react.useMemo)(() => {
		if (approvalFilter === "all") return requests;
		return requests.filter((r) => r.status === approvalFilter);
	}, [requests, approvalFilter]);
	const handleCopyBrowserUrl = async () => {
		try {
			await navigator.clipboard.writeText(window.location.href);
			setCopiedUrl(true);
			showToast("success", "Admin Panel browser URL copied.");
			setTimeout(() => setCopiedUrl(false), 2e3);
		} catch {
			showToast("error", "Could not copy browser URL.");
		}
	};
	const handleReviewRequest = async (id, action) => {
		setReviewingId(id);
		try {
			await panelFetch(`/api/admin/membership-requests/${id}/review`, {
				method: "POST",
				body: JSON.stringify({
					action,
					adminNotes: reviewNotes[id]?.trim() || void 0
				})
			});
			showToast("success", action === "approve" ? "Payment approved and Blue Tick activated." : "Membership request rejected.");
			await loadOverview(false);
		} catch (err) {
			showToast("error", err instanceof Error ? err.message : "Review action failed.");
		} finally {
			setReviewingId(null);
		}
	};
	const handleUploadQrImage = async (file) => {
		setUploadingQr(true);
		try {
			const fd = new FormData();
			fd.append("file", file);
			const uploaded = await panelFetch("/api/admin/upload", {
				method: "POST",
				body: fd
			});
			setQrCodeUrl(uploaded.url);
			showToast("success", "QR uploaded. Save Payment Settings to publish.");
		} catch (err) {
			showToast("error", err instanceof Error ? err.message : "QR upload failed.");
		} finally {
			setUploadingQr(false);
		}
	};
	const handleSavePaymentConfig = async (e) => {
		e.preventDefault();
		setSavingConfig(true);
		try {
			await panelFetch("/api/admin/payment-config", {
				method: "POST",
				body: JSON.stringify({
					recipientName: recipientName.trim(),
					upiId: upiId.trim(),
					phoneNumber: phoneNumber.trim(),
					qrCodeUrl: qrCodeUrl.trim()
				})
			});
			showToast("success", "UPI & QR payment settings saved.");
			await loadOverview(false);
		} catch (err) {
			showToast("error", err instanceof Error ? err.message : "Failed to save payment config.");
		} finally {
			setSavingConfig(false);
		}
	};
	const handleToggleCopyright = async (video) => {
		setBusyVideoId(video.id);
		const nextStatus = video.copyrightStatus === "copyrighted" ? "passed" : "copyrighted";
		try {
			await panelFetch(`/api/admin/videos/${video.id}/copyright`, {
				method: "POST",
				body: JSON.stringify({ copyrightStatus: nextStatus })
			});
			setPreviewVideo((prev) => prev && prev.id === video.id ? {
				...prev,
				copyrightStatus: nextStatus
			} : prev);
			showToast("success", nextStatus === "copyrighted" ? `Flagged "${video.title}" as copyrighted.` : `Cleared copyright on "${video.title}".`);
			await loadOverview(false);
		} catch (err) {
			showToast("error", err instanceof Error ? err.message : "Could not update copyright.");
		} finally {
			setBusyVideoId(null);
		}
	};
	const handleDeleteVideo = async (video) => {
		setBusyVideoId(video.id);
		try {
			await panelFetch(`/api/admin/videos/${video.id}`, { method: "DELETE" });
			setPreviewVideo((prev) => prev && prev.id === video.id ? null : prev);
			showToast("success", `Deleted "${video.title}".`);
			await loadOverview(false);
		} catch (err) {
			showToast("error", err instanceof Error ? err.message : "Could not delete video.");
		} finally {
			setBusyVideoId(null);
		}
	};
	const handleSendNotification = async (e) => {
		e.preventDefault();
		const title = notifTitle.trim();
		const message = notifMessage.trim();
		if (!title || !message) {
			showToast("error", "Title and message are required.");
			return;
		}
		setSendingNotif(true);
		try {
			const resp = await panelFetch("/api/admin/notifications/send", {
				method: "POST",
				body: JSON.stringify({
					targetMode,
					userIds: targetMode === "single" && singleCreatorId ? [singleCreatorId] : void 0,
					milestoneThreshold: targetMode === "milestone" ? notifMilestone : void 0,
					title,
					message
				})
			});
			setNotifTitle("");
			setNotifMessage("");
			showToast("success", `Notification sent to ${resp.sentCount} creator(s).`);
			await loadOverview(false);
		} catch (err) {
			showToast("error", err instanceof Error ? err.message : "Failed to send alert.");
		} finally {
			setSendingNotif(false);
		}
	};
	const runBrowserProbe = async (endpoint) => {
		setProbingApi(true);
		const started = performance.now();
		try {
			const res = await fetch(endpoint, { credentials: "same-origin" });
			const text = await res.text();
			const durationMs = Math.round(performance.now() - started);
			let formatted = text;
			try {
				formatted = JSON.stringify(JSON.parse(text), null, 2);
			} catch {}
			setApiProbeResult({
				endpoint,
				status: `${res.status} ${res.statusText || "OK"}`,
				durationMs,
				preview: formatted.slice(0, 1800)
			});
		} catch (err) {
			setApiProbeResult({
				endpoint,
				status: "ERROR",
				durationMs: Math.round(performance.now() - started),
				preview: err instanceof Error ? err.message : "Request failed"
			});
		} finally {
			setProbingApi(false);
		}
	};
	const handleConfirmProcessPayouts = async (googlePayAuthRef, creatorIds) => {
		setProcessingPayouts(true);
		try {
			const resp = await panelFetch("/api/admin/payouts/process", {
				method: "POST",
				body: JSON.stringify({
					googlePayAuthRef,
					creatorIds
				})
			});
			setPayoutModalOpen(false);
			showToast("success", `Authorized ₹${resp.batch.totalAmountInr.toFixed(2)} via Google Pay and distributed payouts to ${resp.batch.creatorCount} creator(s).`);
			await loadOverview(false);
		} finally {
			setProcessingPayouts(false);
		}
	};
	const navItems = [
		{
			id: "dashboard",
			label: "Dashboard",
			mobileLabel: "Home",
			icon: LayoutDashboard
		},
		{
			id: "creators",
			label: "Creators & Growth",
			mobileLabel: "Creators",
			icon: Users
		},
		{
			id: "uploads",
			label: "Uploads & Live",
			mobileLabel: "Uploads",
			icon: Video
		},
		{
			id: "payments",
			label: "Approvals & QR",
			mobileLabel: "Pay",
			icon: CreditCard,
			badge: pendingApprovals
		},
		{
			id: "alerts",
			label: "Alerts & API Test",
			mobileLabel: "Test",
			icon: Terminal
		}
	];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "min-h-screen bg-[#0b0b0f] text-white pb-24 md:pb-10",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "sticky top-0 z-40 border-b border-white/10 bg-[#101018]/95 backdrop-blur-xl",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-3 min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: ZETFLIX_LOGO_URL,
							alt: "ZetFlix Admin Panel",
							className: "h-10 w-10 rounded-xl object-cover shrink-0 shadow-lg shadow-red-600/20"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 flex-wrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
									className: "text-base sm:text-lg font-extrabold tracking-tight text-white truncate",
									children: "ZetFlix Admin Panel"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300 border border-emerald-500/30",
									children: "Browser Console"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-neutral-400 truncate",
								children: "Live browser control center · Creators, approvals, UPI QR, uploads & API test"
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 shrink-0",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void handleCopyBrowserUrl(),
								className: "min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-neutral-200 hover:bg-white/10 transition cursor-pointer",
								children: [copiedUrl ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "h-3.5 w-3.5 text-emerald-400" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "hidden sm:inline",
									children: copiedUrl ? "Copied" : "Copy Link"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void loadOverview(true),
								disabled: refreshing,
								className: "min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10 transition disabled:opacity-50 cursor-pointer",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: `h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "hidden sm:inline",
									children: "Refresh"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
								href: "/",
								target: "_blank",
								rel: "noreferrer",
								className: "min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-white text-black px-3.5 py-1.5 text-xs font-bold hover:bg-neutral-200 transition whitespace-nowrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Open ZetFlix" })]
							})
						]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("nav", {
					className: "hidden md:flex mx-auto max-w-7xl px-4 sm:px-6 pb-2.5 gap-2 overflow-x-auto",
					children: navItems.map((item) => {
						const Icon = item.icon;
						const active = activeTab === item.id;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setActiveTab(item.id),
							className: `min-h-[40px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition cursor-pointer ${active ? "bg-red-600 text-white shadow-lg shadow-red-600/20" : "bg-[#171722] text-neutral-300 hover:bg-white/10"}`,
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "h-4 w-4" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: item.label }),
								typeof item.badge === "number" && item.badge > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-black tabular-nums",
									children: item.badge
								})
							]
						}, item.id);
					})
				})]
			}),
			toast && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: `fixed top-20 right-4 z-50 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold shadow-2xl ${toast.type === "success" ? "border-emerald-500/30 bg-emerald-950/95 text-emerald-200" : "border-red-500/30 bg-red-950/95 text-red-200"}`,
				children: [toast.type === "success" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "h-4 w-4 text-emerald-400 shrink-0" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "h-4 w-4 text-red-400 shrink-0" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: toast.text })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
				className: "mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6",
				children: [
					loading && !overview ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4",
						children: [
							1,
							2,
							3,
							4
						].map((n) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-28 rounded-2xl border border-white/10 bg-[#15151f] animate-pulse" }, n))
					}) : null,
					!loading && activeTab === "dashboard" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "space-y-6",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-2xl border border-white/10 bg-[#15151f] p-4 space-y-1",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between text-xs text-neutral-400",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Creators" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Users, { className: "h-4 w-4 text-sky-400" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-2xl font-extrabold tabular-nums",
												children: creators.length
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-[11px] text-neutral-500",
												children: "Registered channels"
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-2xl border border-white/10 bg-[#15151f] p-4 space-y-1",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between text-xs text-neutral-400",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Uploads & Views" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "h-4 w-4 text-emerald-400" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-2xl font-extrabold tabular-nums",
												children: videos.length
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[11px] text-neutral-500 tabular-nums",
												children: [totalViews.toLocaleString(), " total views"]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-2xl border border-white/10 bg-[#15151f] p-4 space-y-1",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between text-xs text-neutral-400",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Live Streams" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Radio, { className: "h-4 w-4 text-red-400" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-2xl font-extrabold tabular-nums",
												children: liveStreamsCount
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[11px] text-neutral-500",
												children: [streams.length, " total sessions"]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-2xl border border-white/10 bg-[#15151f] p-4 space-y-1",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between text-xs text-neutral-400",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Pending Approvals" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditCard, { className: "h-4 w-4 text-amber-400" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-2xl font-extrabold tabular-nums",
												children: pendingApprovals
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-[11px] text-neutral-500",
												children: [requests.length, " total requests"]
											})
										]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-1 lg:grid-cols-2 gap-5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "rounded-2xl border border-white/10 bg-[#15151f] p-5 space-y-4",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "flex items-center justify-between",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
											className: "text-sm font-extrabold text-white flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Activity, { className: "h-4 w-4 text-red-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Quick Browser Actions" })]
										})
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => setActiveTab("payments"),
												className: "min-h-[52px] rounded-xl border border-white/10 bg-[#1c1c29] hover:bg-white/10 p-3.5 text-left transition cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-xs font-bold text-white flex items-center gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(QrCode, { className: "h-4 w-4 text-sky-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "UPI QR & Approvals" })]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] text-neutral-400 mt-1",
													children: "Review screenshots & update payment QR"
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => setActiveTab("alerts"),
												className: "min-h-[52px] rounded-xl border border-white/10 bg-[#1c1c29] hover:bg-white/10 p-3.5 text-left transition cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-xs font-bold text-white flex items-center gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bell, { className: "h-4 w-4 text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Bell Alerts & API Test" })]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] text-neutral-400 mt-1",
													children: "Broadcast alerts & probe server endpoints"
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => setActiveTab("uploads"),
												className: "min-h-[52px] rounded-xl border border-white/10 bg-[#1c1c29] hover:bg-white/10 p-3.5 text-left transition cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-xs font-bold text-white flex items-center gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Film, { className: "h-4 w-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Moderate Videos" })]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] text-neutral-400 mt-1",
													children: "Preview uploads, copyright flags & delete"
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => setActiveTab("creators"),
												className: "min-h-[52px] rounded-xl border border-white/10 bg-[#1c1c29] hover:bg-white/10 p-3.5 text-left transition cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-xs font-bold text-white flex items-center gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "h-4 w-4 text-red-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Creator Directory" })]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-[11px] text-neutral-400 mt-1",
													children: "Check growth, Blue Tick & subscribers"
												})]
											})
										]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "rounded-2xl border border-white/10 bg-[#15151f] p-5 space-y-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
										className: "text-sm font-extrabold text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(QrCode, { className: "h-4 w-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Active Merchant Payment Config" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center gap-4 rounded-xl border border-white/10 bg-[#0f0f15] p-3.5",
										children: [qrCodeUrl ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
											src: qrCodeUrl,
											alt: "Merchant QR",
											className: "h-20 w-20 rounded-xl bg-white p-1.5 object-contain shrink-0"
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "h-20 w-20 rounded-xl border border-dashed border-white/15 flex items-center justify-center text-neutral-500 shrink-0",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Image, { className: "h-6 w-6" })
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "min-w-0 space-y-1 text-xs",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "font-bold text-white truncate",
													children: recipientName || "Not configured"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-neutral-400 truncate font-mono",
													children: upiId || "No UPI ID"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-neutral-400 truncate",
													children: phoneNumber || "No phone number"
												})
											]
										})]
									})]
								})]
							}),
							overview?.payoutSummary && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-2xl border border-emerald-500/30 bg-[#15151f] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
									className: "text-sm font-extrabold text-white flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Earth, { className: "h-4 w-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Creator Earnings Calculator (Views × User Location)" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-xs text-neutral-400 mt-0.5 tabular-nums",
									children: [
										"Payable Now: ₹",
										overview.payoutSummary.totalPayableInr.toFixed(2),
										" · Distributed: ₹",
										overview.payoutSummary.totalDistributedInr.toFixed(2)
									]
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setActiveTab("payments"),
										className: "min-h-[38px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer",
										children: "Open Payroll"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setPayoutModalOpen(true),
										disabled: overview.payoutSummary.totalPayableInr <= 0,
										className: "min-h-[38px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-xs font-extrabold text-white inline-flex items-center gap-2 cursor-pointer",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "h-4 w-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											"Process Payouts (₹",
											overview.payoutSummary.totalPayableInr.toFixed(2),
											")"
										] })]
									})]
								})]
							})
						]
					}),
					!loading && activeTab === "creators" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "space-y-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative flex-1 min-w-[220px] max-w-md",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: creatorSearch,
									onChange: (e) => setCreatorSearch(e.target.value),
									placeholder: "Search creator name, @handle, email...",
									className: "w-full min-h-[42px] pl-10 pr-3 rounded-xl border border-white/10 bg-[#15151f] text-sm text-white outline-none focus:border-red-500"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex flex-wrap gap-1.5",
								children: MILESTONES.map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setMilestoneFilter(m.threshold),
									className: `min-h-[36px] px-3 rounded-xl text-xs font-bold transition cursor-pointer ${milestoneFilter === m.threshold ? "bg-red-600 text-white" : "bg-[#15151f] text-neutral-300 border border-white/10 hover:bg-white/10"}`,
									children: m.label
								}, m.threshold))
							})]
						}), filteredCreators.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "rounded-2xl border border-white/10 bg-[#15151f] p-8 text-center text-sm text-neutral-400",
							children: "No creators match this filter yet."
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-1 md:grid-cols-2 gap-3",
							children: filteredCreators.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-2xl border border-white/10 bg-[#15151f] p-4 flex items-center justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center gap-3 min-w-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MediaImage, {
										src: c.avatarUrl,
										alt: c.name,
										fallbackType: "avatar",
										className: "h-11 w-11 rounded-full object-cover shrink-0"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-1.5 text-sm font-bold text-white",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "truncate",
													children: c.name
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VerifiedBadge, {
													verified: c.isVerified,
													size: "xs"
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "text-xs text-neutral-400 truncate",
												children: [
													formatHandle(c.handle),
													" · ",
													c.email
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "text-[11px] text-neutral-500 mt-0.5 tabular-nums",
												children: [
													c.subscriberCount.toLocaleString(),
													" subs · ",
													c.videoCount + c.shortCount,
													" uploads ·",
													" ",
													c.totalViews.toLocaleString(),
													" views"
												]
											})
										]
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										setTargetMode("single");
										setSingleCreatorId(c.id);
										setActiveTab("alerts");
									},
									className: "min-h-[38px] shrink-0 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer",
									children: "Notify"
								})]
							}, c.id))
						})]
					}),
					!loading && activeTab === "uploads" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "space-y-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-wrap items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative flex-1 min-w-[220px] max-w-md",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									value: contentSearch,
									onChange: (e) => setContentSearch(e.target.value),
									placeholder: "Search video title or creator...",
									className: "w-full min-h-[42px] pl-10 pr-3 rounded-xl border border-white/10 bg-[#15151f] text-sm text-white outline-none focus:border-red-500"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex flex-wrap gap-1.5",
								children: [
									"all",
									"videos",
									"shorts",
									"copyrighted"
								].map((f) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setContentFilter(f),
									className: `min-h-[36px] px-3 rounded-xl text-xs font-bold capitalize transition cursor-pointer ${contentFilter === f ? "bg-red-600 text-white" : "bg-[#15151f] text-neutral-300 border border-white/10 hover:bg-white/10"}`,
									children: f
								}, f))
							})]
						}), filteredVideos.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "rounded-2xl border border-white/10 bg-[#15151f] p-8 text-center text-sm text-neutral-400",
							children: "No uploaded videos or Shorts found yet."
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4",
							children: filteredVideos.map((v) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-2xl border border-white/10 bg-[#15151f] overflow-hidden flex flex-col",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => setPreviewVideo(v),
									className: "relative aspect-video bg-black group cursor-pointer",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MediaImage, {
											src: v.thumbnailUrl,
											alt: v.title,
											fallbackType: "video",
											className: "w-full h-full object-cover"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { className: "h-9 w-9 text-white fill-white" })
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "absolute bottom-2 right-2 rounded-md bg-black/80 px-2 py-0.5 text-[10px] font-bold text-white",
											children: v.isShort ? "Short" : "Video"
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "p-3.5 space-y-2.5 flex-1 flex flex-col justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
										className: "text-sm font-bold text-white line-clamp-2",
										children: v.title
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "text-xs text-neutral-400 mt-0.5 truncate",
										children: [
											v.channelName,
											" · ",
											v.views.toLocaleString(),
											" views"
										]
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between gap-2 pt-2 border-t border-white/10",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: busyVideoId === v.id,
											onClick: () => void handleToggleCopyright(v),
											className: `min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold cursor-pointer ${v.copyrightStatus === "copyrighted" ? "bg-emerald-600/20 text-emerald-300 border border-emerald-500/30" : "bg-amber-500/20 text-amber-300 border border-amber-500/30"}`,
											children: v.copyrightStatus === "copyrighted" ? "Clear Copyright" : "Flag Copyright"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											disabled: busyVideoId === v.id,
											onClick: () => void handleDeleteVideo(v),
											className: "min-h-[34px] px-2.5 rounded-lg bg-red-600/20 text-red-300 border border-red-500/30 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Delete" })]
										})]
									})]
								})]
							}, v.id))
						})]
					}),
					!loading && activeTab === "payments" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "space-y-6",
						children: [
							overview?.payoutSummary && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-2xl border border-emerald-500/30 bg-[#15151f] p-5 space-y-4",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
											className: "text-sm font-extrabold text-white flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Earth, { className: "h-4 w-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Creator Earnings Calculator & Google Pay Payouts" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-neutral-400 mt-0.5",
											children: "Earnings calculated by copyright-clean view counts and user location. Click Process Payouts to authorize total funds via Google Pay before distributing to bank accounts."
										})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setPayoutModalOpen(true),
											disabled: overview.payoutSummary.totalPayableInr <= 0,
											className: "min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-xs font-extrabold text-white inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-lg shadow-emerald-600/20",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "h-4 w-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												"Process Payouts (₹",
												overview.payoutSummary.totalPayableInr.toFixed(2),
												")"
											] })]
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "grid grid-cols-1 sm:grid-cols-3 gap-3",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "rounded-xl border border-emerald-500/30 bg-[#0f0f15] p-3",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-[11px] text-neutral-400",
													children: "Net Payable Balance"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-xl font-extrabold text-emerald-400 tabular-nums mt-0.5",
													children: ["₹", overview.payoutSummary.totalPayableInr.toFixed(2)]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "rounded-xl border border-white/10 bg-[#0f0f15] p-3",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-[11px] text-neutral-400",
													children: "Gross Location Earnings"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-xl font-extrabold text-white tabular-nums mt-0.5",
													children: ["₹", overview.payoutSummary.totalGrossInr.toFixed(2)]
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "rounded-xl border border-white/10 bg-[#0f0f15] p-3",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-[11px] text-neutral-400",
													children: "Total Distributed"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-xl font-extrabold text-sky-400 tabular-nums mt-0.5",
													children: ["₹", overview.payoutSummary.totalDistributedInr.toFixed(2)]
												})]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "space-y-2 max-h-64 overflow-y-auto pr-1",
										children: overview.payoutSummary.creatorsEarnings.map((row) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "rounded-xl border border-white/10 bg-[#0f0f15] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "min-w-0 space-y-0.5",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center gap-1.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "text-xs font-bold text-white truncate",
															children: row.creatorName
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "text-[11px] text-neutral-400",
															children: ["@", row.creatorHandle]
														})]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
														className: "text-[11px] text-neutral-400 tabular-nums",
														children: [
															row.eligibleViews.toLocaleString(),
															" clean views · Location: ",
															row.primaryLocation,
															row.locationBreakdown.length > 0 ? ` (${row.locationBreakdown.map((l) => `${l.location}: ${l.views}`).join(", ")})` : ""
														]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
														className: "text-[11px] text-neutral-300 flex items-center gap-1",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Building2, { className: "h-3 w-3 text-sky-400 shrink-0" }), row.hasBankAccount ? `${row.bankName} · ${row.bankAccountMasked} (${row.ifscCode})` : "Bank account not linked yet"]
													})
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-right shrink-0 tabular-nums",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-sm font-extrabold text-emerald-400",
													children: [
														"₹",
														row.netPayableInr.toFixed(2),
														" payable"
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-[11px] text-neutral-500",
													children: ["Gross ₹", row.grossEarnedInr.toFixed(2)]
												})]
											})]
										}, row.creatorId))
									}),
									overview.payoutSummary.payoutBatches.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "pt-2 border-t border-white/10 space-y-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
											className: "text-xs font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Landmark, { className: "h-3.5 w-3.5 text-sky-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Processed Payout Batches" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "space-y-1.5 max-h-40 overflow-y-auto pr-1",
											children: overview.payoutSummary.payoutBatches.map((batch) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "rounded-lg bg-[#0f0f15] px-3 py-2 text-xs flex items-center justify-between gap-2",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "font-bold text-white truncate",
													children: [
														"₹",
														batch.totalAmountInr.toFixed(2),
														" (",
														batch.creatorCount,
														" creators) · Ref: ",
														batch.googlePayAuthRef
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "text-[11px] text-emerald-400 shrink-0",
													children: formatDateTime(batch.createdAt)
												})]
											}, batch.id))
										})]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-2xl border border-white/10 bg-[#15151f] p-5 space-y-4",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
										className: "text-sm font-extrabold text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Award, { className: "h-4 w-4 text-sky-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Membership Approvals" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "flex gap-1.5",
										children: [
											"pending",
											"approved",
											"rejected",
											"all"
										].map((status) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setApprovalFilter(status),
											className: `min-h-[34px] px-3 rounded-lg text-xs font-bold capitalize cursor-pointer ${approvalFilter === status ? "bg-red-600 text-white" : "bg-[#0f0f15] text-neutral-300 border border-white/10"}`,
											children: status
										}, status))
									})]
								}), filteredRequests.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-xs text-neutral-400 py-4 text-center",
									children: [
										"No membership payment requests in \"",
										approvalFilter,
										"\"."
									]
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "space-y-3",
									children: filteredRequests.map((reqItem) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-xl border border-white/10 bg-[#0f0f15] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-1",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-2 flex-wrap",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "text-sm font-bold text-white",
															children: reqItem.userName
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
															className: "text-xs text-neutral-400",
															children: [
																formatHandle(reqItem.userHandle),
																" · ₹",
																reqItem.amountInr,
																" (",
																reqItem.plan,
																")"
															]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-neutral-200",
															children: reqItem.status
														})
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "text-xs text-neutral-400 font-mono",
													children: [
														"UPI Ref: ",
														reqItem.upiRef || "N/A",
														" · ",
														formatDateTime(reqItem.createdAt)
													]
												}),
												reqItem.screenshotUrl && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => setLightboxUrl(reqItem.screenshotUrl || null),
													className: "text-xs text-sky-400 hover:underline font-semibold cursor-pointer",
													children: "View Payment Screenshot"
												})
											]
										}), reqItem.status === "pending" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-2",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "text",
													placeholder: "Optional note...",
													value: reviewNotes[reqItem.id] || "",
													onChange: (e) => setReviewNotes((prev) => ({
														...prev,
														[reqItem.id]: e.target.value
													})),
													className: "min-h-[38px] px-3 rounded-lg border border-white/10 bg-[#15151f] text-xs text-white outline-none"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													disabled: reviewingId === reqItem.id,
													onClick: () => void handleReviewRequest(reqItem.id, "approve"),
													className: "min-h-[38px] px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white inline-flex items-center gap-1 cursor-pointer",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Approve" })]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													disabled: reviewingId === reqItem.id,
													onClick: () => void handleReviewRequest(reqItem.id, "reject"),
													className: "min-h-[38px] px-3.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-bold text-white inline-flex items-center gap-1 cursor-pointer",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleX, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Reject" })]
												})
											]
										})]
									}, reqItem.id))
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-1 lg:grid-cols-12 gap-5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
									onSubmit: (e) => void handleSavePaymentConfig(e),
									className: "lg:col-span-7 rounded-2xl border border-white/10 bg-[#15151f] p-5 space-y-4",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
											className: "text-sm font-extrabold text-white flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(QrCode, { className: "h-4 w-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "UPI / Merchant QR Settings" })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs text-neutral-400 mb-1",
												children: "Recipient Name"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: recipientName,
												onChange: (e) => setRecipientName(e.target.value),
												className: "w-full min-h-[42px] px-3 rounded-xl border border-white/10 bg-[#0f0f15] text-sm text-white outline-none focus:border-red-500"
											})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs text-neutral-400 mb-1",
												children: "UPI ID"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: upiId,
												onChange: (e) => setUpiId(e.target.value),
												className: "w-full min-h-[42px] px-3 rounded-xl border border-white/10 bg-[#0f0f15] text-sm text-white outline-none focus:border-red-500 font-mono"
											})] })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs text-neutral-400 mb-1",
												children: "Phone Number"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: phoneNumber,
												onChange: (e) => setPhoneNumber(e.target.value),
												className: "w-full min-h-[42px] px-3 rounded-xl border border-white/10 bg-[#0f0f15] text-sm text-white outline-none focus:border-red-500"
											})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs text-neutral-400 mb-1",
												children: "QR Image URL"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: qrCodeUrl,
												onChange: (e) => setQrCodeUrl(e.target.value),
												className: "w-full min-h-[42px] px-3 rounded-xl border border-white/10 bg-[#0f0f15] text-sm text-white outline-none focus:border-red-500"
											})] })]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 px-4 text-xs font-bold text-white cursor-pointer",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "h-4 w-4" }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: uploadingQr ? "Uploading..." : "Upload QR Image" }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "file",
														accept: "image/*",
														className: "hidden",
														onChange: (e) => {
															const f = e.target.files?.[0];
															if (f) handleUploadQrImage(f);
														}
													})
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "submit",
												disabled: savingConfig,
												className: "min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-red-600 hover:bg-red-500 px-5 text-xs font-bold text-white disabled:opacity-50 cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "h-4 w-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: savingConfig ? "Saving..." : "Save Payment Settings" })]
											})]
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "lg:col-span-5 rounded-2xl border border-white/10 bg-[#15151f] p-5 flex flex-col items-center justify-center text-center space-y-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
											className: "text-xs font-bold uppercase tracking-wider text-neutral-400",
											children: "Live QR Preview"
										}),
										qrCodeUrl ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "rounded-2xl bg-white p-3.5 shadow-xl",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
												src: qrCodeUrl,
												alt: "Live UPI QR",
												className: "h-52 w-52 object-contain"
											})
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "h-52 w-52 rounded-2xl border border-dashed border-white/15 flex items-center justify-center text-neutral-500 text-xs",
											children: "No QR uploaded"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-xs text-neutral-300",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-bold text-white",
												children: recipientName || "Recipient"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-neutral-400 font-mono",
												children: upiId || "UPI ID"
											})]
										})
									]
								})]
							})
						]
					}),
					!loading && activeTab === "alerts" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "grid grid-cols-1 lg:grid-cols-12 gap-5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "lg:col-span-6 rounded-2xl border border-white/10 bg-[#15151f] p-5 space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
									className: "text-sm font-extrabold text-white flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bell, { className: "h-4 w-4 text-amber-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Send Bell Notification" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
									onSubmit: (e) => void handleSendNotification(e),
									className: "space-y-3",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "grid grid-cols-3 gap-2",
											children: [
												"all",
												"milestone",
												"single"
											].map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
												type: "button",
												onClick: () => setTargetMode(m),
												className: `min-h-[38px] rounded-xl text-xs font-bold capitalize cursor-pointer ${targetMode === m ? "bg-red-600 text-white" : "bg-[#0f0f15] text-neutral-300 border border-white/10"}`,
												children: m
											}, m))
										}),
										targetMode === "single" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
											value: singleCreatorId,
											onChange: (e) => setSingleCreatorId(e.target.value),
											className: "w-full min-h-[42px] px-3 rounded-xl border border-white/10 bg-[#0f0f15] text-sm text-white outline-none",
											children: creators.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
												value: "",
												children: "No creators registered yet"
											}) : creators.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
												value: c.id,
												children: [
													c.name,
													" (",
													formatHandle(c.handle),
													")"
												]
											}, c.id))
										}),
										targetMode === "milestone" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
											value: notifMilestone,
											onChange: (e) => setNotifMilestone(Number(e.target.value)),
											className: "w-full min-h-[42px] px-3 rounded-xl border border-white/10 bg-[#0f0f15] text-sm text-white outline-none",
											children: MILESTONES.filter((m) => m.threshold > 0).map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
												value: m.threshold,
												children: [m.label, " subscribers"]
											}, m.threshold))
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
											type: "text",
											placeholder: "Notification title...",
											value: notifTitle,
											onChange: (e) => setNotifTitle(e.target.value),
											className: "w-full min-h-[42px] px-3 rounded-xl border border-white/10 bg-[#0f0f15] text-sm text-white outline-none focus:border-red-500"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
											rows: 3,
											placeholder: "Notification message...",
											value: notifMessage,
											onChange: (e) => setNotifMessage(e.target.value),
											className: "w-full p-3 rounded-xl border border-white/10 bg-[#0f0f15] text-sm text-white outline-none focus:border-red-500"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "submit",
											disabled: sendingNotif,
											className: "w-full min-h-[44px] rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "h-4 w-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: sendingNotif ? "Sending..." : "Send Bell Notification" })]
										})
									]
								}),
								recentNotifications.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "pt-3 border-t border-white/10 space-y-2 max-h-48 overflow-y-auto",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "text-[11px] font-bold uppercase text-neutral-400",
										children: [
											"Recent Alerts (",
											recentNotifications.length,
											")"
										]
									}), recentNotifications.slice(0, 5).map((n) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-lg bg-[#0f0f15] p-2.5 text-xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "font-bold text-white",
											children: n.title
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-neutral-400 mt-0.5",
											children: n.message
										})]
									}, n.id))]
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "lg:col-span-6 rounded-2xl border border-white/10 bg-[#15151f] p-5 space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
									className: "text-sm font-extrabold text-white flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Terminal, { className: "h-4 w-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Browser API Live Tester" })]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-neutral-400",
									children: "Click any endpoint below to test live server & database connectivity directly in your browser."
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex flex-wrap gap-2",
									children: [
										"/api/admin/overview",
										"/api/admin/membership-requests",
										"/api/videos?type=video",
										"/api/auth/me"
									].map((ep) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										disabled: probingApi,
										onClick: () => void runBrowserProbe(ep),
										className: "min-h-[38px] px-3 rounded-xl border border-white/10 bg-[#0f0f15] hover:bg-white/10 text-xs font-mono text-sky-300 cursor-pointer",
										children: ["GET ", ep]
									}, ep))
								}),
								apiProbeResult ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "rounded-xl border border-white/10 bg-[#0b0b10] p-3.5 space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between text-xs",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-mono text-white",
											children: apiProbeResult.endpoint
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
											className: "rounded-md bg-emerald-500/20 px-2 py-0.5 font-bold text-emerald-300",
											children: [
												apiProbeResult.status,
												" · ",
												apiProbeResult.durationMs,
												"ms"
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", {
										className: "max-h-72 overflow-auto text-[11px] leading-relaxed text-neutral-300 font-mono whitespace-pre-wrap break-all",
										children: apiProbeResult.preview
									})]
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "rounded-xl border border-dashed border-white/10 bg-[#0f0f15] p-6 text-center text-xs text-neutral-500",
									children: "Select an endpoint above to inspect the live response JSON in the browser."
								})
							]
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("nav", {
				"aria-label": "Admin Panel Mobile Navigation",
				className: "md:hidden fixed bottom-0 left-0 right-0 z-40 h-[calc(58px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-[#101018]/95 backdrop-blur-xl border-t border-white/10 grid grid-cols-5 items-center",
				children: navItems.map((item) => {
					const Icon = item.icon;
					const active = activeTab === item.id;
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => setActiveTab(item.id),
						className: `relative flex flex-col items-center justify-center gap-0.5 h-full cursor-pointer ${active ? "text-red-400" : "text-neutral-400"}`,
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "w-5 h-5" }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[10px] font-semibold",
								children: item.mobileLabel
							}),
							typeof item.badge === "number" && item.badge > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "absolute top-1.5 right-3 min-w-[16px] h-[16px] px-1 rounded-full bg-amber-400 text-[9px] font-extrabold text-black flex items-center justify-center tabular-nums",
								children: item.badge > 9 ? "9+" : item.badge
							})
						]
					}, item.id);
				})
			}),
			previewVideo && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-3 sm:p-5",
				onClick: () => setPreviewVideo(null),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "w-full max-w-3xl rounded-2xl border border-white/15 bg-[#121218] overflow-hidden shadow-2xl",
					onClick: (e) => e.stopPropagation(),
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-sm font-extrabold text-white truncate",
								children: previewVideo.title
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-[11px] text-neutral-400 truncate",
								children: [
									previewVideo.channelName,
									" (",
									formatHandle(previewVideo.channelHandle),
									")"
								]
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setPreviewVideo(null),
							className: "min-h-[36px] min-w-[36px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer",
							"aria-label": "Close preview",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "h-4 w-4" })
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("video", {
						src: previewVideo.videoUrl,
						poster: previewVideo.thumbnailUrl || void 0,
						controls: true,
						autoPlay: true,
						playsInline: true,
						className: "w-full max-h-[60vh] bg-black object-contain"
					})]
				})
			}),
			lightboxUrl && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4",
				onClick: () => setLightboxUrl(null),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "relative max-h-[90vh] max-w-4xl rounded-2xl border border-white/15 bg-[#121218] p-3",
					onClick: (e) => e.stopPropagation(),
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setLightboxUrl(null),
						className: "absolute right-3 top-3 rounded-xl bg-black/70 p-2 text-white hover:bg-black cursor-pointer",
						"aria-label": "Close screenshot",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "h-5 w-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
						src: lightboxUrl,
						alt: "Payment screenshot",
						className: "max-h-[82vh] w-auto rounded-xl object-contain"
					})]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(GooglePayPayoutModal, {
				open: payoutModalOpen,
				title: "Process Creator Payouts via Google Pay",
				subtitle: "Authorize the location-calculated total via Google Pay before distributing funds to creators' bank accounts.",
				actionLabel: "Process Payouts",
				creatorsEarnings: overview?.payoutSummary?.creatorsEarnings ?? [],
				paymentConfig: overview?.paymentConfig,
				submitting: processingPayouts,
				onClose: () => setPayoutModalOpen(false),
				onConfirm: handleConfirmProcessPayouts
			})
		]
	});
}
// src/admin-panel-main.tsx
(0, import_client.createRoot)(document.getElementById("root")).render(/* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_react.StrictMode, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ErrorBoundary, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AdminPanelApp, {}) }) }));
