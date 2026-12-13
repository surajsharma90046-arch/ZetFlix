import { A as Copy, C as Landmark, D as ExternalLink, E as Eye, F as createLucideIcon, I as require_client, L as require_react, M as Check, N as Building2, O as Earth, P as Bell, S as Play, _ as Send, a as MediaImage, b as Radio, c as X, d as Upload, f as TrendingUp, g as ShieldAlert, h as ShieldCheck, i as VerifiedBadge, j as CircleCheck, k as CreditCard, l as Wallet, m as Smartphone, n as GooglePayPayoutModal, o as require_jsx_runtime, p as Trash2, s as ZETFLIX_LOGO_URL, t as ErrorBoundary, u as Users, v as Search, w as Image, x as QrCode, y as RefreshCw } from "./src-CAld8GgA.js";
import { n as Award, t as CircleX } from "./circle-x-DjAuXxQi.js";
import { a as ChartColumn, i as Download, n as SlidersVertical, r as House, t as ZoomIn } from "./zoom-in-CpvtkJQo.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var UserCheck = createLucideIcon("user-check", [
	["path", {
		d: "m16 11 2 2 4-4",
		key: "9rsbq5"
	}],
	["path", {
		d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
		key: "1yyitq"
	}],
	["circle", {
		cx: "9",
		cy: "7",
		r: "4",
		key: "nufk8"
	}]
]);
// src/AdminApp.tsx
var import_client = require_client();
var import_react = require_react();
var import_jsx_runtime = require_jsx_runtime();
var MILESTONES = [
	{
		label: "All (0+)",
		shortLabel: "All",
		threshold: 0
	},
	{
		label: "1K+",
		shortLabel: "1K",
		threshold: 1e3
	},
	{
		label: "10K+",
		shortLabel: "10K",
		threshold: 1e4
	},
	{
		label: "100K+",
		shortLabel: "100K",
		threshold: 1e5
	},
	{
		label: "1M+",
		shortLabel: "1M",
		threshold: 1e6
	},
	{
		label: "10M+",
		shortLabel: "10M",
		threshold: 1e7
	},
	{
		label: "100M+",
		shortLabel: "100M",
		threshold: 1e8
	}
];
var NOTIFICATION_TEMPLATES = [
	{
		label: "ZetFlix Promotion",
		title: "ZetFlix Creator Spotlight",
		message: "Great job creating on ZetFlix! Keep publishing Shorts and Videos to grow your channel."
	},
	{
		label: "Milestone Unlocked",
		title: "Subscriber Milestone Reached!",
		message: "Congratulations on crossing a new ZetFlix subscriber milestone! Thank you for building with us."
	},
	{
		label: "Account Update",
		title: "Important ZetFlix Account Notice",
		message: "Please check your channel profile and membership settings for the latest ZetFlix updates."
	}
];
async function adminFetch(url, options = {}) {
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
function formatHandle(raw) {
	return `@${(raw || "").replace(/@+/g, "").trim() || "creator"}`;
}
function AdminApp({ embedded = false, onSwitchPanel, onDataMutated } = {}) {
	const [activeTab, setActiveTab] = (0, import_react.useState)("overview");
	const [manageTab, setManageTab] = (0, import_react.useState)("approvals");
	const [overview, setOverview] = (0, import_react.useState)(null);
	const [loading, setLoading] = (0, import_react.useState)(true);
	const [refreshing, setRefreshing] = (0, import_react.useState)(false);
	const [toast, setToast] = (0, import_react.useState)(null);
	const [milestoneThreshold, setMilestoneThreshold] = (0, import_react.useState)(0);
	const [creatorSearch, setCreatorSearch] = (0, import_react.useState)("");
	const [selectedCreatorIds, setSelectedCreatorIds] = (0, import_react.useState)([]);
	const [inspectedCreatorId, setInspectedCreatorId] = (0, import_react.useState)("");
	const [copiedId, setCopiedId] = (0, import_react.useState)(null);
	const [previewVideo, setPreviewVideo] = (0, import_react.useState)(null);
	const [targetMode, setTargetMode] = (0, import_react.useState)("single");
	const [notifSingleCreatorId, setNotifSingleCreatorId] = (0, import_react.useState)("");
	const [notifMilestoneThreshold, setNotifMilestoneThreshold] = (0, import_react.useState)(1e3);
	const [notifTitle, setNotifTitle] = (0, import_react.useState)("");
	const [notifMessage, setNotifMessage] = (0, import_react.useState)("");
	const [sendingNotif, setSendingNotif] = (0, import_react.useState)(false);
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
	const [contentFilter, setContentFilter] = (0, import_react.useState)("all");
	const [contentSearch, setContentSearch] = (0, import_react.useState)("");
	const [confirmDeleteVideoId, setConfirmDeleteVideoId] = (0, import_react.useState)(null);
	const [busyVideoId, setBusyVideoId] = (0, import_react.useState)(null);
	const [payoutModalOpen, setPayoutModalOpen] = (0, import_react.useState)(false);
	const [processingPayouts, setProcessingPayouts] = (0, import_react.useState)(false);
	const [installPromptEvent, setInstallPromptEvent] = (0, import_react.useState)(null);
	const [isStandaloneAdmin, setIsStandaloneAdmin] = (0, import_react.useState)(false);
	const [installGuideOpen, setInstallGuideOpen] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
		setIsStandaloneAdmin(standalone);
		const onBeforeInstall = (e) => {
			e.preventDefault();
			setInstallPromptEvent(e);
		};
		const onInstalled = () => {
			setIsStandaloneAdmin(true);
			setInstallPromptEvent(null);
			setInstallGuideOpen(false);
		};
		window.addEventListener("beforeinstallprompt", onBeforeInstall);
		window.addEventListener("appinstalled", onInstalled);
		return () => {
			window.removeEventListener("beforeinstallprompt", onBeforeInstall);
			window.removeEventListener("appinstalled", onInstalled);
		};
	}, []);
	const handleInstallAdminApp = async () => {
		if (installPromptEvent) {
			await installPromptEvent.prompt();
			const { outcome } = await installPromptEvent.userChoice;
			if (outcome === "accepted") {
				setIsStandaloneAdmin(true);
				setInstallPromptEvent(null);
			}
			return;
		}
		setInstallGuideOpen(true);
	};
	const showToast = (0, import_react.useCallback)((type, text) => {
		setToast({
			type,
			text
		});
	}, []);
	(0, import_react.useEffect)(() => {
		if (!toast) return;
		const t = setTimeout(() => setToast(null), 4500);
		return () => clearTimeout(t);
	}, [toast]);
	const loadOverview = (0, import_react.useCallback)(async (isManual = false) => {
		if (isManual) setRefreshing(true);
		try {
			const data = await adminFetch("/api/admin/overview");
			setOverview(data);
			setRecipientName(data.paymentConfig.recipientName || "");
			setUpiId(data.paymentConfig.upiId || "");
			setPhoneNumber(data.paymentConfig.phoneNumber || "");
			setQrCodeUrl(data.paymentConfig.qrCodeUrl || "");
			setNotifSingleCreatorId((prev) => prev && data.creators.some((c) => c.id === prev) ? prev : data.creators[0]?.id || "");
			setInspectedCreatorId((prev) => prev && data.creators.some((c) => c.id === prev) ? prev : data.creators[0]?.id || "");
		} catch (err) {
			showToast("error", err instanceof Error ? err.message : "Failed to load admin overview.");
		} finally {
			setLoading(false);
			setRefreshing(false);
		}
	}, [showToast]);
	(0, import_react.useEffect)(() => {
		loadOverview(false);
	}, [loadOverview]);
	const creators = overview?.creators ?? [];
	const requests = overview?.requests ?? [];
	const videos = overview?.videos ?? [];
	const streams = overview?.streams ?? [];
	const recentNotifications = overview?.recentNotifications ?? [];
	const pendingCount = (0, import_react.useMemo)(() => requests.filter((r) => r.status === "pending").length, [requests]);
	const totalPlatformViews = (0, import_react.useMemo)(() => videos.reduce((sum, v) => sum + v.views, 0), [videos]);
	const totalPlatformSubs = (0, import_react.useMemo)(() => creators.reduce((sum, c) => sum + c.subscriberCount, 0), [creators]);
	const milestoneCounts = (0, import_react.useMemo)(() => {
		const map = {};
		for (const m of MILESTONES) map[m.threshold] = creators.filter((c) => c.subscriberCount >= m.threshold).length;
		return map;
	}, [creators]);
	const sortedCreatorsByGrowth = (0, import_react.useMemo)(() => {
		return [...creators].filter((c) => c.subscriberCount >= milestoneThreshold).sort((a, b) => b.subscriberCount - a.subscriberCount || b.totalViews - a.totalViews);
	}, [creators, milestoneThreshold]);
	const maxCreatorViews = (0, import_react.useMemo)(() => Math.max(1, ...creators.map((c) => c.totalViews)), [creators]);
	const filteredCreators = (0, import_react.useMemo)(() => {
		const q = creatorSearch.trim().toLowerCase().replace(/^@/, "");
		return creators.filter((c) => {
			if (!q) return true;
			return c.name.toLowerCase().includes(q) || c.handle.toLowerCase().includes(q) || c.id.toLowerCase().includes(q) || c.email.toLowerCase().includes(q);
		});
	}, [creators, creatorSearch]);
	const inspectedCreator = (0, import_react.useMemo)(() => creators.find((c) => c.id === inspectedCreatorId) || creators[0] || null, [creators, inspectedCreatorId]);
	const inspectedCreatorVideos = (0, import_react.useMemo)(() => inspectedCreator ? videos.filter((v) => v.channelId === inspectedCreator.id) : [], [videos, inspectedCreator]);
	const inspectedCreatorStreams = (0, import_react.useMemo)(() => inspectedCreator ? streams.filter((s) => s.channelId === inspectedCreator.id) : [], [streams, inspectedCreator]);
	const filteredRequests = (0, import_react.useMemo)(() => {
		if (approvalFilter === "all") return requests;
		return requests.filter((r) => r.status === approvalFilter);
	}, [requests, approvalFilter]);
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
	const creatorLookup = (0, import_react.useMemo)(() => {
		const map = /* @__PURE__ */ new Map();
		for (const c of creators) map.set(c.id, c);
		return map;
	}, [creators]);
	const toggleCreatorSelected = (id) => {
		setSelectedCreatorIds((prev) => prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]);
	};
	const openNotifyForCreator = (creator) => {
		setTargetMode("single");
		setNotifSingleCreatorId(creator.id);
		setActiveTab("manage");
		setManageTab("notifications");
	};
	const openNotifyForSelected = () => {
		if (selectedCreatorIds.length === 0) return;
		setTargetMode("selected");
		setActiveTab("manage");
		setManageTab("notifications");
	};
	const openNotifyForMilestone = (threshold) => {
		if (threshold === 0) setTargetMode("all");
		else {
			setTargetMode("milestone");
			setNotifMilestoneThreshold(threshold);
		}
		setActiveTab("manage");
		setManageTab("notifications");
	};
	const handleCopyId = async (id) => {
		try {
			await navigator.clipboard.writeText(id);
			setCopiedId(id);
			setTimeout(() => setCopiedId((curr) => curr === id ? null : curr), 1800);
		} catch {
			showToast("error", "Could not copy ID to clipboard.");
		}
	};
	const handleSendNotification = async (e) => {
		e.preventDefault();
		const title = notifTitle.trim();
		const message = notifMessage.trim();
		if (!title || !message) {
			showToast("error", "Please enter both a notification title and message.");
			return;
		}
		let userIds;
		if (targetMode === "single") {
			if (!notifSingleCreatorId) {
				showToast("error", "Please select a creator to notify.");
				return;
			}
			userIds = [notifSingleCreatorId];
		} else if (targetMode === "selected") {
			if (selectedCreatorIds.length === 0) {
				showToast("error", "Please select at least one creator.");
				return;
			}
			userIds = selectedCreatorIds;
		}
		setSendingNotif(true);
		try {
			const resp = await adminFetch("/api/admin/notifications/send", {
				method: "POST",
				body: JSON.stringify({
					targetMode,
					userIds,
					milestoneThreshold: targetMode === "milestone" ? notifMilestoneThreshold : void 0,
					title,
					message
				})
			});
			setNotifTitle("");
			setNotifMessage("");
			showToast("success", `Bell notification delivered to ${resp.sentCount} creator${resp.sentCount === 1 ? "" : "s"}.`);
			await loadOverview(false);
			onDataMutated?.();
		} catch (err) {
			showToast("error", err instanceof Error ? err.message : "Failed to send notification.");
		} finally {
			setSendingNotif(false);
		}
	};
	const handleReviewRequest = async (id, action) => {
		setReviewingId(id);
		try {
			await adminFetch(`/api/admin/membership-requests/${id}/review`, {
				method: "POST",
				body: JSON.stringify({
					action,
					adminNotes: reviewNotes[id]?.trim() || void 0
				})
			});
			showToast("success", action === "approve" ? "Payment verified! Blue Tick & Membership activated." : "Membership request rejected and user notified.");
			await loadOverview(false);
			onDataMutated?.();
		} catch (err) {
			showToast("error", err instanceof Error ? err.message : "Review failed.");
		} finally {
			setReviewingId(null);
		}
	};
	const handleUploadQrImage = async (file) => {
		setUploadingQr(true);
		try {
			const fd = new FormData();
			fd.append("file", file);
			const uploaded = await adminFetch("/api/admin/upload", {
				method: "POST",
				body: fd
			});
			setQrCodeUrl(uploaded.url);
			showToast("success", "QR code image uploaded. Click Save Payment Settings to publish.");
		} catch (err) {
			showToast("error", err instanceof Error ? err.message : "QR image upload failed.");
		} finally {
			setUploadingQr(false);
		}
	};
	const handleSavePaymentConfig = async (e) => {
		e.preventDefault();
		setSavingConfig(true);
		try {
			await adminFetch("/api/admin/payment-config", {
				method: "POST",
				body: JSON.stringify({
					recipientName: recipientName.trim(),
					upiId: upiId.trim(),
					phoneNumber: phoneNumber.trim(),
					qrCodeUrl: qrCodeUrl.trim()
				})
			});
			showToast("success", "Payment & QR settings saved and broadcast to ZetFlix users.");
			await loadOverview(false);
			onDataMutated?.();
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
			await adminFetch(`/api/admin/videos/${video.id}/copyright`, {
				method: "POST",
				body: JSON.stringify({ copyrightStatus: nextStatus })
			});
			setPreviewVideo((prev) => prev && prev.id === video.id ? {
				...prev,
				copyrightStatus: nextStatus
			} : prev);
			showToast("success", nextStatus === "copyrighted" ? `Flagged "${video.title}" for copyright and notified creator.` : `Cleared copyright on "${video.title}" and enabled monetization.`);
			await loadOverview(false);
			onDataMutated?.();
		} catch (err) {
			showToast("error", err instanceof Error ? err.message : "Could not update copyright status.");
		} finally {
			setBusyVideoId(null);
		}
	};
	const handleDeleteVideo = async (video) => {
		setBusyVideoId(video.id);
		try {
			await adminFetch(`/api/admin/videos/${video.id}`, { method: "DELETE" });
			setConfirmDeleteVideoId(null);
			setPreviewVideo((prev) => prev && prev.id === video.id ? null : prev);
			showToast("success", `Deleted "${video.title}" permanently.`);
			await loadOverview(false);
			onDataMutated?.();
		} catch (err) {
			showToast("error", err instanceof Error ? err.message : "Could not delete video.");
		} finally {
			setBusyVideoId(null);
		}
	};
	const handleConfirmProcessPayouts = async (googlePayAuthRef, creatorIds) => {
		setProcessingPayouts(true);
		try {
			const resp = await adminFetch("/api/admin/payouts/process", {
				method: "POST",
				body: JSON.stringify({
					googlePayAuthRef,
					creatorIds
				})
			});
			setPayoutModalOpen(false);
			showToast("success", `Authorized ₹${resp.batch.totalAmountInr.toFixed(2)} via Google Pay and distributed payouts to ${resp.batch.creatorCount} creator(s).`);
			await loadOverview(false);
			onDataMutated?.();
		} finally {
			setProcessingPayouts(false);
		}
	};
	const recipientPreviewCount = (0, import_react.useMemo)(() => {
		if (targetMode === "all") return creators.length;
		if (targetMode === "milestone") return creators.filter((c) => c.subscriberCount >= notifMilestoneThreshold).length;
		if (targetMode === "selected") return selectedCreatorIds.length;
		return notifSingleCreatorId ? 1 : 0;
	}, [
		targetMode,
		creators,
		notifMilestoneThreshold,
		selectedCreatorIds,
		notifSingleCreatorId
	]);
	const activeMilestoneMeta = MILESTONES.find((m) => m.threshold === milestoneThreshold) || MILESTONES[0];
	const adminNavItems = [
		{
			id: "overview",
			label: "Home Overview",
			mobileLabel: "Home",
			icon: House
		},
		{
			id: "growth",
			label: "Growth & Milestones",
			mobileLabel: "Growth",
			icon: TrendingUp
		},
		{
			id: "inspect",
			label: "Channel Inspect",
			mobileLabel: "Inspect",
			icon: UserCheck
		},
		{
			id: "preview",
			label: "Video Preview & Live",
			mobileLabel: "Preview",
			icon: Play
		},
		{
			id: "manage",
			label: "Management",
			mobileLabel: "Manage",
			icon: SlidersVertical,
			badge: pendingCount
		}
	];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: `${embedded ? "min-h-[calc(100vh-44px)]" : "min-h-screen"} bg-[#0b0b0f] text-white pb-24 md:pb-10`,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: `${embedded ? "relative" : "sticky top-0 z-40"} border-b border-white/10 bg-[#0f0f15]/95 backdrop-blur-xl`,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-3 min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: ZETFLIX_LOGO_URL,
							alt: "ZetFlix Admin logo",
							className: "h-10 w-10 rounded-xl object-cover shrink-0 shadow-lg shadow-red-600/20"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 flex-wrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
									className: "text-base sm:text-lg font-extrabold tracking-tight text-white truncate",
									children: "ZetFlix Admin"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "rounded-md bg-red-600/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-red-400 border border-red-500/25",
									children: "Control Center"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-neutral-400 truncate",
								children: "Home overview, creator growth, channel inspect, video preview & management"
							})]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 shrink-0",
						children: [
							!isStandaloneAdmin && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void handleInstallAdminApp(),
								className: "min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-600/20 px-3 py-1.5 text-xs font-bold text-red-200 hover:bg-red-600/30 transition whitespace-nowrap cursor-pointer",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Install Admin App" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => void loadOverview(true),
								disabled: refreshing,
								className: "min-h-[38px] inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/10 transition disabled:opacity-50 whitespace-nowrap cursor-pointer",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: `h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}` }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "hidden sm:inline",
									children: "Refresh"
								})]
							}),
							onSwitchPanel ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: () => onSwitchPanel("zetflix"),
								className: "min-h-[38px] hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-white text-black px-3.5 py-1.5 text-xs font-bold hover:bg-neutral-200 transition whitespace-nowrap cursor-pointer",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "ZetFlix App" })]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
								href: "/",
								target: "_blank",
								rel: "noreferrer",
								className: "min-h-[38px] hidden sm:inline-flex items-center gap-2 rounded-xl bg-white text-black px-3.5 py-1.5 text-xs font-bold hover:bg-neutral-200 transition whitespace-nowrap",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ExternalLink, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Open ZetFlix App" })]
							})
						]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("nav", {
					className: "hidden md:flex mx-auto max-w-7xl px-4 sm:px-6 pb-2.5 gap-2 overflow-x-auto no-scrollbar",
					children: adminNavItems.map((item) => {
						const Icon = item.icon;
						const active = activeTab === item.id;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: () => setActiveTab(item.id),
							className: `min-h-[40px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${active ? "bg-red-600 text-white shadow-lg shadow-red-600/20" : "bg-[#171720] text-neutral-300 hover:bg-white/10"}`,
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
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
				className: "mx-auto max-w-7xl px-4 py-5 sm:px-6 space-y-6",
				children: [
					toast && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: `flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-xl ${toast.type === "success" ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-200" : "border-red-500/30 bg-red-500/15 text-red-200"}`,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2.5",
							children: [toast.type === "success" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "h-4 w-4 shrink-0 text-emerald-400" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { className: "h-4 w-4 shrink-0 text-red-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: toast.text })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setToast(null),
							className: "rounded-lg p-1 hover:bg-white/10 transition cursor-pointer",
							"aria-label": "Dismiss notification",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "h-4 w-4" })
						})]
					}),
					loading && !overview ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "rounded-2xl border border-white/10 bg-[#15151d] p-12 text-center text-neutral-400",
						children: "Loading ZetFlix Admin Console..."
					}) : null,
					overview && activeTab === "overview" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-6",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
								className: "grid grid-cols-2 gap-3 lg:grid-cols-4",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-2xl border border-white/10 bg-[#15151d] p-4",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between text-neutral-400 text-xs font-semibold",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Real Creators" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Users, { className: "h-4 w-4 text-sky-400" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "mt-2 text-2xl font-extrabold text-white tabular-nums",
												children: creators.length.toLocaleString()
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "mt-0.5 text-xs text-neutral-500 tabular-nums",
												children: [totalPlatformSubs.toLocaleString(), " total subscriptions"]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-2xl border border-white/10 bg-[#15151d] p-4",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between text-neutral-400 text-xs font-semibold",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Total Views" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eye, { className: "h-4 w-4 text-emerald-400" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "mt-2 text-2xl font-extrabold text-white tabular-nums",
												children: totalPlatformViews.toLocaleString()
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "mt-0.5 text-xs text-neutral-500 tabular-nums",
												children: [videos.length, " videos & Shorts"]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-2xl border border-white/10 bg-[#15151d] p-4",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between text-neutral-400 text-xs font-semibold",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Pending Blue Tick" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CreditCard, { className: "h-4 w-4 text-amber-400" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "mt-2 text-2xl font-extrabold text-white tabular-nums",
												children: pendingCount
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "mt-0.5 text-xs text-neutral-500 tabular-nums",
												children: [requests.filter((r) => r.status === "approved").length, " approved total"]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-2xl border border-white/10 bg-[#15151d] p-4",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between text-neutral-400 text-xs font-semibold",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Live Streams" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Radio, { className: "h-4 w-4 text-red-400" })]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "mt-2 text-2xl font-extrabold text-white tabular-nums",
												children: streams.filter((s) => s.isLive).length
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "mt-0.5 text-xs text-neutral-500 tabular-nums",
												children: [streams.length, " total broadcast sessions"]
											})
										]
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
								className: "grid grid-cols-2 lg:grid-cols-4 gap-3",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setActiveTab("growth"),
										className: "min-h-[82px] rounded-2xl border border-white/10 bg-[#15151d] hover:bg-white/5 p-4 text-left space-y-1.5 transition cursor-pointer",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, { className: "h-5 w-5 text-emerald-400" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-sm font-bold text-white",
												children: "Platform Growth"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-xs text-neutral-400",
												children: "Milestones & creator tiers"
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setActiveTab("inspect"),
										className: "min-h-[82px] rounded-2xl border border-white/10 bg-[#15151d] hover:bg-white/5 p-4 text-left space-y-1.5 transition cursor-pointer",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserCheck, { className: "h-5 w-5 text-sky-400" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-sm font-bold text-white",
												children: "Channel Inspect"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-xs text-neutral-400",
												children: "Audit channels & stats"
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setActiveTab("preview"),
										className: "min-h-[82px] rounded-2xl border border-white/10 bg-[#15151d] hover:bg-white/5 p-4 text-left space-y-1.5 transition cursor-pointer",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { className: "h-5 w-5 text-red-400" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-sm font-bold text-white",
												children: "Video Preview"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-xs text-neutral-400",
												children: "Watch, copyright & delete"
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											setActiveTab("manage");
											setManageTab("payouts");
										},
										className: "min-h-[82px] rounded-2xl border border-emerald-500/30 bg-[#15151d] hover:bg-emerald-500/10 p-4 text-left space-y-1.5 transition cursor-pointer",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "h-5 w-5 text-emerald-400" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "text-sm font-bold text-white",
												children: "Creator Payouts"
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "text-xs text-emerald-300 font-semibold tabular-nums",
												children: [
													"₹",
													(overview.payoutSummary?.totalPayableInr ?? 0).toFixed(2),
													" unpaid"
												]
											})
										]
									})
								]
							}),
							overview.payoutSummary && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", {
								className: "rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-[#171724] to-[#12121a] p-5 space-y-4",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
										className: "text-base font-extrabold text-white flex items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Earth, { className: "h-4 w-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Creator Earnings Calculator (Views × User Location)" })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "text-xs text-neutral-400 mt-0.5",
										children: [
											"Total calculated payout ready: ₹",
											overview.payoutSummary.totalPayableInr.toFixed(2),
											" · Distributed: ₹",
											overview.payoutSummary.totalDistributedInr.toFixed(2)
										]
									})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-wrap items-center gap-2",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => {
												setActiveTab("manage");
												setManageTab("payouts");
											},
											className: "min-h-[40px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer",
											children: "View Breakdown"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
											type: "button",
											onClick: () => setPayoutModalOpen(true),
											disabled: overview.payoutSummary.totalPayableInr <= 0,
											className: "min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-xs font-extrabold text-white inline-flex items-center gap-2 cursor-pointer shadow-lg shadow-emerald-600/20",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "h-4 w-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
												"Process Payouts (₹",
												overview.payoutSummary.totalPayableInr.toFixed(2),
												")"
											] })]
										})]
									})]
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid gap-5 lg:grid-cols-12",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
									className: "lg:col-span-7 rounded-2xl border border-white/10 bg-[#15151d] p-5 space-y-4",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "text-base font-extrabold text-white",
											children: "Recent Uploads Queue"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => setActiveTab("preview"),
											className: "text-xs font-semibold text-sky-400 hover:underline cursor-pointer",
											children: "Open Video Preview"
										})]
									}), videos.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-neutral-400",
										children: "No videos or Shorts published yet."
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "space-y-2.5",
										children: videos.slice(0, 5).map((v) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0f0f15] p-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-3 min-w-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MediaImage, {
													src: v.thumbnailUrl,
													alt: v.title,
													fallbackType: "video",
													className: "h-12 w-20 rounded-lg object-cover bg-black shrink-0"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "min-w-0",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-xs font-bold text-white truncate",
														children: v.title
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
														className: "text-[11px] text-neutral-400 tabular-nums",
														children: [
															v.channelName,
															" · ",
															v.isShort ? "Short" : "Video",
															" ·",
															" ",
															v.views.toLocaleString(),
															" views"
														]
													})]
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => setPreviewVideo(v),
												className: "min-h-[36px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Preview" })]
											})]
										}, v.id))
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
									className: "lg:col-span-5 rounded-2xl border border-white/10 bg-[#15151d] p-5 space-y-4",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-center justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "text-base font-extrabold text-white",
											children: "Blue Tick Queue"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											onClick: () => {
												setActiveTab("manage");
												setManageTab("approvals");
											},
											className: "text-xs font-semibold text-sky-400 hover:underline cursor-pointer",
											children: "Manage all"
										})]
									}), requests.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-neutral-400",
										children: "No membership verification submissions yet."
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "space-y-2.5",
										children: requests.slice(0, 5).map((reqItem) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0f0f15] p-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2.5 min-w-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MediaImage, {
													src: reqItem.userAvatar,
													alt: reqItem.userName,
													fallbackType: "avatar",
													className: "h-9 w-9 rounded-full object-cover shrink-0"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "min-w-0",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-xs font-bold text-white truncate",
														children: reqItem.userName
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
														className: "text-[11px] text-neutral-400 tabular-nums",
														children: [
															reqItem.plan,
															" · ₹",
															reqItem.amountInr
														]
													})]
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: `rounded-md px-2 py-0.5 text-[10px] font-bold uppercase shrink-0 ${reqItem.status === "approved" ? "bg-emerald-500/20 text-emerald-300" : reqItem.status === "rejected" ? "bg-red-500/20 text-red-300" : "bg-amber-500/20 text-amber-300"}`,
												children: reqItem.status
											})]
										}, reqItem.id))
									})]
								})]
							})
						]
					}),
					overview && activeTab === "growth" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "space-y-5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-2xl border border-white/10 bg-[#15151d] p-4 sm:p-5 space-y-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
									className: "text-base font-extrabold text-white flex items-center gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartColumn, { className: "h-4 w-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Platform Growth & Subscriber Milestone Tiers" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-neutral-400",
									children: "Track real subscriber tiers across channels (new accounts start at 0)."
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => openNotifyForMilestone(milestoneThreshold),
									disabled: sortedCreatorsByGrowth.length === 0,
									className: "min-h-[38px] inline-flex items-center gap-2 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-500 transition disabled:opacity-40 cursor-pointer",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
										"Send Bell Alert to ",
										activeMilestoneMeta.shortLabel,
										" List"
									] })]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7",
								children: MILESTONES.map((m) => {
									const active = milestoneThreshold === m.threshold;
									const count = milestoneCounts[m.threshold] ?? 0;
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setMilestoneThreshold(m.threshold),
										className: `flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${active ? "border-red-500 bg-red-600/20 text-white" : "border-white/10 bg-[#0f0f15] text-neutral-300 hover:bg-white/5"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-extrabold",
											children: m.label
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: `rounded-lg px-2 py-0.5 text-[11px] font-bold tabular-nums ${active ? "bg-red-600 text-white" : count > 0 ? "bg-emerald-500/20 text-emerald-300" : "bg-white/5 text-neutral-500"}`,
											children: count
										})]
									}, m.threshold);
								})
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-2xl border border-white/10 bg-[#15151d] p-4 sm:p-5 space-y-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
								className: "text-sm font-extrabold text-white",
								children: [
									"Creator Growth Leaderboard (",
									sortedCreatorsByGrowth.length,
									")"
								]
							}), sortedCreatorsByGrowth.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "rounded-xl border border-dashed border-white/15 bg-[#0f0f15] p-10 text-center space-y-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Award, { className: "mx-auto h-9 w-9 text-neutral-500" }),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "text-sm font-bold text-white",
										children: [
											"No creators in ",
											activeMilestoneMeta.label,
											" tier yet"
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "text-xs text-neutral-400",
										children: [
											"Creators appear here once their real subscriber count reaches",
											" ",
											milestoneThreshold.toLocaleString(),
											"."
										]
									})
								]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "space-y-3",
								children: sortedCreatorsByGrowth.map((creator, idx) => {
									const viewBarPct = Math.max(4, Math.round(creator.totalViews / maxCreatorViews * 100));
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-xl border border-white/10 bg-[#0f0f15] p-3.5 space-y-2.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center justify-between gap-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-3 min-w-0",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "w-6 text-xs font-bold text-neutral-400 tabular-nums shrink-0",
														children: ["#", idx + 1]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MediaImage, {
														src: creator.avatarUrl,
														alt: creator.name,
														fallbackType: "avatar",
														className: "h-10 w-10 rounded-full object-cover shrink-0"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "min-w-0",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center gap-1.5",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "text-sm font-bold text-white truncate",
																children: creator.name
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VerifiedBadge, {
																verified: creator.isVerified,
																size: "xs"
															})]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
															className: "text-xs text-neutral-400 truncate",
															children: [
																formatHandle(creator.handle),
																" · Joined ",
																formatDateTime(creator.createdAt)
															]
														})]
													})
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-4 tabular-nums",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-right",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
														className: "text-xs font-extrabold text-white",
														children: [creator.subscriberCount.toLocaleString(), " subs"]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
														className: "text-[11px] text-neutral-400",
														children: [
															creator.totalViews.toLocaleString(),
															" views · ",
															creator.videoCount + creator.shortCount,
															" uploads"
														]
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => {
														setInspectedCreatorId(creator.id);
														setActiveTab("inspect");
													},
													className: "min-h-[36px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer",
													children: "Inspect"
												})]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "h-2 rounded-full bg-white/5 overflow-hidden",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "h-full bg-gradient-to-r from-red-600 to-amber-500 transition-all",
												style: { width: `${viewBarPct}%` }
											})
										})]
									}, creator.id);
								})
							})]
						})]
					}),
					overview && activeTab === "inspect" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "grid gap-5 lg:grid-cols-12",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "lg:col-span-5 rounded-2xl border border-white/10 bg-[#15151d] p-4 space-y-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
										className: "text-base font-extrabold text-white",
										children: [
											"Channels (",
											creators.length,
											")"
										]
									}), selectedCreatorIds.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: openNotifyForSelected,
										className: "min-h-[34px] inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-500 cursor-pointer",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bell, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
											"Notify (",
											selectedCreatorIds.length,
											")"
										] })]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "relative",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: creatorSearch,
										onChange: (e) => setCreatorSearch(e.target.value),
										placeholder: "Search creator name, @handle, ID, email...",
										className: "w-full rounded-xl border border-white/10 bg-[#0f0f15] py-2.5 pl-10 pr-4 text-xs text-white placeholder:text-neutral-500 focus:border-red-500 focus:outline-none"
									})]
								}),
								filteredCreators.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-neutral-400 py-6 text-center",
									children: "No creators match your search."
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "max-h-[540px] space-y-2 overflow-y-auto pr-1",
									children: filteredCreators.map((creator) => {
										const isInspected = inspectedCreator?.id === creator.id;
										const isSelected = selectedCreatorIds.includes(creator.id);
										return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											onClick: () => setInspectedCreatorId(creator.id),
											className: `flex items-center justify-between gap-3 rounded-xl border p-3 transition cursor-pointer ${isInspected ? "border-red-500 bg-red-600/15" : "border-white/10 bg-[#0f0f15] hover:border-white/20"}`,
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-2.5 min-w-0",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "checkbox",
														checked: isSelected,
														onClick: (e) => e.stopPropagation(),
														onChange: () => toggleCreatorSelected(creator.id),
														"aria-label": `Select ${creator.name}`,
														className: "h-4 w-4 rounded border-white/20 bg-black accent-red-600 shrink-0 cursor-pointer"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MediaImage, {
														src: creator.avatarUrl,
														alt: creator.name,
														fallbackType: "avatar",
														className: "h-10 w-10 rounded-full object-cover shrink-0"
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "min-w-0",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center gap-1.5",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "text-xs font-bold text-white truncate",
																children: creator.name
															}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VerifiedBadge, {
																verified: creator.isVerified,
																size: "xs"
															})]
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
															className: "text-[11px] text-neutral-400 truncate",
															children: [
																formatHandle(creator.handle),
																" · ",
																creator.subscriberCount.toLocaleString(),
																" subs"
															]
														})]
													})
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-[11px] text-neutral-400 tabular-nums shrink-0",
												children: [creator.videoCount + creator.shortCount, " uploads"]
											})]
										}, creator.id);
									})
								})
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "lg:col-span-7 rounded-2xl border border-white/10 bg-[#15151d] p-5 space-y-5",
							children: !inspectedCreator ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "py-16 text-center text-xs text-neutral-400",
								children: "Select a channel on the left to inspect its details, uploads, and live streams."
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-white/10 pb-4",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-start gap-3.5 min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MediaImage, {
											src: inspectedCreator.avatarUrl,
											alt: inspectedCreator.name,
											fallbackType: "avatar",
											className: "h-16 w-16 rounded-full object-cover border border-white/15 shrink-0"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "min-w-0 space-y-1",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex flex-wrap items-center gap-2",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
															className: "text-lg font-extrabold text-white truncate",
															children: inspectedCreator.name
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)(VerifiedBadge, {
															verified: inspectedCreator.isVerified,
															size: "sm"
														}),
														inspectedCreator.membershipPlan !== "none" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "rounded-md bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold uppercase text-sky-300 border border-sky-500/30",
															children: inspectedCreator.membershipPlan
														})
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "text-xs text-neutral-300",
													children: [
														formatHandle(inspectedCreator.handle),
														" · ",
														inspectedCreator.email
													]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex flex-wrap items-center gap-2 pt-0.5",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														onClick: () => void handleCopyId(inspectedCreator.id),
														className: "inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-0.5 font-mono text-[11px] text-neutral-300 hover:bg-white/10 cursor-pointer",
														children: [
															"ID: ",
															inspectedCreator.id,
															copiedId === inspectedCreator.id ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "h-3 w-3 text-emerald-400" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "h-3 w-3 text-neutral-400" })
														]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "text-[11px] text-neutral-500",
														children: ["Joined ", formatDateTime(inspectedCreator.createdAt)]
													})]
												})
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => openNotifyForCreator(inspectedCreator),
										className: "min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500 shrink-0 cursor-pointer",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bell, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Send Bell Alert" })]
									})]
								}),
								inspectedCreator.bio && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs text-neutral-300 rounded-xl bg-[#0f0f15] p-3 border border-white/10",
									children: inspectedCreator.bio
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "grid grid-cols-2 sm:grid-cols-4 gap-3 text-center",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "rounded-xl bg-[#0f0f15] border border-white/10 p-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-base font-extrabold text-white tabular-nums",
												children: inspectedCreator.subscriberCount.toLocaleString()
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[11px] text-neutral-400",
												children: "Subscribers"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "rounded-xl bg-[#0f0f15] border border-white/10 p-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-base font-extrabold text-white tabular-nums",
												children: inspectedCreator.videoCount
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[11px] text-neutral-400",
												children: "Videos"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "rounded-xl bg-[#0f0f15] border border-white/10 p-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-base font-extrabold text-white tabular-nums",
												children: inspectedCreator.shortCount
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[11px] text-neutral-400",
												children: "Shorts"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "rounded-xl bg-[#0f0f15] border border-white/10 p-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-base font-extrabold text-white tabular-nums",
												children: inspectedCreator.totalViews.toLocaleString()
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-[11px] text-neutral-400",
												children: "Total Views"
											})]
										})
									]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h4", {
										className: "text-sm font-bold text-white",
										children: [
											"Channel Uploads (",
											inspectedCreatorVideos.length,
											")"
										]
									}), inspectedCreatorVideos.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-xs text-neutral-400",
										children: "This channel has not published any videos or Shorts yet."
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "space-y-2.5 max-h-[300px] overflow-y-auto pr-1",
										children: inspectedCreatorVideos.map((v) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0f0f15] p-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center gap-3 min-w-0",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MediaImage, {
													src: v.thumbnailUrl,
													alt: v.title,
													fallbackType: "video",
													className: "h-12 w-20 rounded-lg object-cover bg-black shrink-0"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "min-w-0",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-xs font-bold text-white truncate",
														children: v.title
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
														className: "text-[11px] text-neutral-400 tabular-nums",
														children: [
															v.isShort ? "Short" : "Video",
															" · ",
															v.visibility,
															" ·",
															" ",
															v.views.toLocaleString(),
															" views"
														]
													})]
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => setPreviewVideo(v),
												className: "min-h-[36px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Preview" })]
											})]
										}, v.id))
									})]
								}),
								inspectedCreatorStreams.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h4", {
										className: "text-sm font-bold text-white",
										children: [
											"Live Broadcasts (",
											inspectedCreatorStreams.length,
											")"
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "space-y-2",
										children: inspectedCreatorStreams.map((st) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center justify-between rounded-xl border border-white/10 bg-[#0f0f15] px-3 py-2 text-xs",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "font-semibold text-white truncate",
												children: st.title
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "text-neutral-400 tabular-nums shrink-0",
												children: [
													st.isLive ? "LIVE" : "Ended",
													" · ",
													st.viewerCount,
													" viewers"
												]
											})]
										}, st.id))
									})]
								})
							] })
						})]
					}),
					overview && activeTab === "preview" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "space-y-6",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-2xl border border-white/10 bg-[#15151d] p-4 sm:p-5 space-y-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center justify-between gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex flex-wrap gap-2",
									children: [
										{
											id: "all",
											label: `All (${videos.length})`
										},
										{
											id: "videos",
											label: `Videos (${videos.filter((v) => !v.isShort).length})`
										},
										{
											id: "shorts",
											label: `Shorts (${videos.filter((v) => v.isShort).length})`
										},
										{
											id: "copyrighted",
											label: `Copyrighted (${videos.filter((v) => v.copyrightStatus === "copyrighted").length})`
										}
									].map((tab) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => setContentFilter(tab.id),
										className: `min-h-[38px] rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${contentFilter === tab.id ? "bg-white text-black" : "bg-[#0f0f15] text-neutral-300 border border-white/10 hover:bg-white/10"}`,
										children: tab.label
									}, tab.id))
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "relative w-full sm:w-72",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										type: "text",
										value: contentSearch,
										onChange: (e) => setContentSearch(e.target.value),
										placeholder: "Search title, channel, or video ID...",
										className: "w-full rounded-xl border border-white/10 bg-[#0f0f15] py-2 pl-9 pr-3 text-xs text-white placeholder:text-neutral-500 focus:border-red-500 focus:outline-none"
									})]
								})]
							}), filteredVideos.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-neutral-400",
								children: "No uploaded videos or Shorts match this filter."
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "space-y-3",
								children: filteredVideos.map((v) => {
									const isCopyrighted = v.copyrightStatus === "copyrighted";
									return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-col gap-3 rounded-xl border border-white/10 bg-[#0f0f15] p-3.5 sm:flex-row sm:items-center sm:justify-between",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-start gap-3 min-w-0",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => setPreviewVideo(v),
												className: "relative h-16 w-28 shrink-0 rounded-lg overflow-hidden bg-black group cursor-pointer",
												title: "Play Video Preview",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MediaImage, {
													src: v.thumbnailUrl,
													alt: v.title,
													fallbackType: "video",
													className: "h-full w-full object-cover"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: "absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 flex items-center justify-center transition",
													children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { className: "h-5 w-5 text-white fill-current" })
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "min-w-0 space-y-1",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex flex-wrap items-center gap-2",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "text-sm font-bold text-white truncate",
															children: v.title
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-neutral-300",
															children: v.isShort ? "Short" : "Video"
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: `rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${isCopyrighted ? "bg-red-500/20 text-red-300" : "bg-emerald-500/20 text-emerald-300"}`,
															children: isCopyrighted ? "Copyright Claim" : "Monetization Clean"
														})
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "text-xs text-neutral-400 tabular-nums",
													children: [
														v.channelName,
														" (",
														formatHandle(v.channelHandle),
														") · ",
														v.views.toLocaleString(),
														" views · ",
														v.visibility
													]
												})]
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center gap-2 shrink-0",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => setPreviewVideo(v),
													className: "min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-bold text-white transition cursor-pointer",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Preview" })]
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													disabled: busyVideoId === v.id,
													onClick: () => void handleToggleCopyright(v),
													className: `min-h-[38px] rounded-xl px-3 py-2 text-xs font-bold transition disabled:opacity-50 cursor-pointer ${isCopyrighted ? "bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600/30" : "bg-amber-600/20 text-amber-300 border border-amber-500/30 hover:bg-amber-600/30"}`,
													children: isCopyrighted ? "Clear Copyright" : "Flag Copyright"
												}),
												confirmDeleteVideoId === v.id ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-1.5",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														disabled: busyVideoId === v.id,
														onClick: () => void handleDeleteVideo(v),
														className: "min-h-[38px] rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-500 transition cursor-pointer",
														children: "Confirm Delete"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => setConfirmDeleteVideoId(null),
														className: "min-h-[38px] rounded-xl bg-white/10 px-2.5 py-2 text-xs font-semibold text-neutral-300 hover:bg-white/15 cursor-pointer",
														children: "Cancel"
													})]
												}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => setConfirmDeleteVideoId(v.id),
													className: "min-h-[38px] inline-flex items-center gap-1 rounded-xl border border-red-500/30 bg-red-600/10 px-3 py-2 text-xs font-bold text-red-300 hover:bg-red-600/20 transition cursor-pointer",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Delete" })]
												})
											]
										})]
									}, v.id);
								})
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-2xl border border-white/10 bg-[#15151d] p-4 sm:p-5 space-y-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-base font-extrabold text-white",
								children: "Live Streams Monitor"
							}), streams.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-neutral-400",
								children: "No live stream broadcasts recorded yet."
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid gap-3 md:grid-cols-2",
								children: streams.map((st) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0f0f15] p-3.5",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: `rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${st.isLive ? "bg-red-600 text-white" : "bg-white/10 text-neutral-400"}`,
												children: st.isLive ? "LIVE" : "ENDED"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "text-sm font-bold text-white truncate",
												children: st.title
											})]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
											className: "mt-1 text-xs text-neutral-400 tabular-nums",
											children: [
												st.channelName,
												" · ",
												st.category,
												" · ",
												st.viewerCount.toLocaleString(),
												" viewers"
											]
										})]
									})
								}, st.id))
							})]
						})]
					}),
					overview && activeTab === "manage" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "space-y-5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap gap-2",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setManageTab("approvals"),
										className: `min-h-[40px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer transition ${manageTab === "approvals" ? "bg-white text-black" : "bg-[#15151d] text-neutral-300 border border-white/10 hover:bg-white/10"}`,
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "h-4 w-4" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Blue Tick Approvals" }),
											pendingCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-black tabular-nums",
												children: pendingCount
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setManageTab("notifications"),
										className: `min-h-[40px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer transition ${manageTab === "notifications" ? "bg-white text-black" : "bg-[#15151d] text-neutral-300 border border-white/10 hover:bg-white/10"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bell, { className: "h-4 w-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Bell Notifications" })]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setManageTab("payouts"),
										className: `min-h-[40px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer transition ${manageTab === "payouts" ? "bg-emerald-500 text-black" : "bg-[#15151d] text-neutral-300 border border-white/10 hover:bg-white/10"}`,
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wallet, { className: "h-4 w-4" }),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Creator Payouts" }),
											(overview.payoutSummary?.totalPayableInr ?? 0) > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
												className: "rounded-md bg-black/20 px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums",
												children: ["₹", (overview.payoutSummary?.totalPayableInr ?? 0).toFixed(0)]
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setManageTab("payment"),
										className: `min-h-[40px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer transition ${manageTab === "payment" ? "bg-white text-black" : "bg-[#15151d] text-neutral-300 border border-white/10 hover:bg-white/10"}`,
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(QrCode, { className: "h-4 w-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "UPI QR & Payment Setup" })]
									})
								]
							}),
							manageTab === "payouts" && overview.payoutSummary && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-5",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-2xl border border-emerald-500/30 bg-[#15151d] p-5 space-y-4",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
													className: "text-base font-extrabold text-white flex items-center gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Earth, { className: "h-4 w-4 text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Location-Calculated Creator Earnings & Bank Payouts" })]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-xs text-neutral-400 mt-0.5",
													children: "Calculates each creator's payable balance from copyright-clean view counts and viewer/user location. Click Process Payouts to authorize the total via Google Pay before distributing to creators' bank accounts."
												})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
													type: "button",
													onClick: () => setPayoutModalOpen(true),
													disabled: overview.payoutSummary.totalPayableInr <= 0,
													className: "min-h-[42px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-xs font-extrabold text-white inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-lg shadow-emerald-600/20",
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
														className: "rounded-xl border border-emerald-500/30 bg-[#0f0f15] p-3.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "text-xs text-neutral-400",
															children: "Net Payable to Creators"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
															className: "text-2xl font-extrabold text-emerald-400 tabular-nums mt-1",
															children: ["₹", overview.payoutSummary.totalPayableInr.toFixed(2)]
														})]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "rounded-xl border border-white/10 bg-[#0f0f15] p-3.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "text-xs text-neutral-400",
															children: "Gross Location Earnings"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
															className: "text-2xl font-extrabold text-white tabular-nums mt-1",
															children: ["₹", overview.payoutSummary.totalGrossInr.toFixed(2)]
														})]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "rounded-xl border border-white/10 bg-[#0f0f15] p-3.5",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "text-xs text-neutral-400",
															children: "Already Distributed"
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
															className: "text-2xl font-extrabold text-sky-400 tabular-nums mt-1",
															children: ["₹", overview.payoutSummary.totalDistributedInr.toFixed(2)]
														})]
													})
												]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "grid grid-cols-2 sm:grid-cols-5 gap-2",
												children: overview.payoutSummary.locationRpmRates.map((rate) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "rounded-xl border border-white/10 bg-[#0f0f15] p-2.5 text-[11px]",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
														className: "text-neutral-400 truncate",
														children: rate.region
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "font-extrabold text-white tabular-nums mt-0.5",
														children: [
															"₹",
															rate.rpmInr,
															" / 1K views"
														]
													})]
												}, rate.region))
											})
										]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-2xl border border-white/10 bg-[#15151d] p-5 space-y-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
											className: "text-sm font-extrabold text-white",
											children: [
												"Creators Earnings Breakdown (",
												overview.payoutSummary.creatorsEarnings.length,
												")"
											]
										}), overview.payoutSummary.creatorsEarnings.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-neutral-400",
											children: "No creators registered yet."
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "space-y-2.5",
											children: overview.payoutSummary.creatorsEarnings.map((row) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "rounded-xl border border-white/10 bg-[#0f0f15] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "min-w-0 space-y-1",
													children: [
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
															className: "flex items-center gap-2 flex-wrap",
															children: [
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																	className: "text-sm font-bold text-white truncate",
																	children: row.creatorName
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																	className: "text-xs text-neutral-400",
																	children: ["@", row.creatorHandle]
																}),
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)(VerifiedBadge, {
																	verified: row.isVerified,
																	size: "xs"
																})
															]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
															className: "text-xs text-neutral-400 tabular-nums",
															children: [
																row.eligibleViews.toLocaleString(),
																" clean views · Primary:",
																" ",
																/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
																	className: "text-neutral-200",
																	children: row.primaryLocation
																}),
																row.locationBreakdown.length > 0 ? ` · ${row.locationBreakdown.map((l) => `${l.location}: ${l.views} (₹${l.earnedInr.toFixed(2)})`).join(", ")}` : ""
															]
														}),
														/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
															className: "text-[11px] text-neutral-300 flex items-center gap-1.5",
															children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Building2, { className: "h-3.5 w-3.5 text-sky-400 shrink-0" }), row.hasBankAccount ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
																className: "font-mono",
																children: [
																	row.bankName,
																	" · ",
																	row.bankAccountMasked,
																	" · ",
																	row.ifscCode
																]
															}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "text-amber-300",
																children: "Bank account not linked yet (creator sets in Studio → Earn)"
															})]
														})
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "text-right shrink-0 tabular-nums",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
														className: "text-base font-extrabold text-emerald-400",
														children: [
															"₹",
															row.netPayableInr.toFixed(2),
															" payable"
														]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
														className: "text-[11px] text-neutral-500",
														children: [
															"Gross ₹",
															row.grossEarnedInr.toFixed(2),
															" · Paid ₹",
															row.alreadyPaidInr.toFixed(2)
														]
													})]
												})]
											}, row.creatorId))
										})]
									}),
									overview.payoutSummary.payoutBatches.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-2xl border border-white/10 bg-[#15151d] p-5 space-y-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
											className: "text-sm font-extrabold text-white flex items-center gap-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Landmark, { className: "h-4 w-4 text-sky-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Google Pay Authorized Payout Batches" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "space-y-2.5",
											children: overview.payoutSummary.payoutBatches.map((batch) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "rounded-xl border border-white/10 bg-[#0f0f15] p-3.5 space-y-1.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex flex-wrap items-center justify-between gap-2 text-xs",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "font-bold text-white",
														children: [
															"₹",
															batch.totalAmountInr.toFixed(2),
															" · ",
															batch.creatorCount,
															" creator(s)"
														]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300",
														children: ["GPay Auth · ", batch.initiatedFrom]
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
													className: "text-[11px] text-neutral-400 font-mono",
													children: [
														"Ref: ",
														batch.googlePayAuthRef,
														" · ",
														formatDateTime(batch.createdAt)
													]
												})]
											}, batch.id))
										})]
									})
								]
							}),
							manageTab === "notifications" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid gap-6 lg:grid-cols-12",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
									onSubmit: handleSendNotification,
									className: "lg:col-span-7 rounded-2xl border border-white/10 bg-[#15151d] p-5 space-y-5",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "text-base font-extrabold text-white",
											children: "Send Notification to Creator Bell Icon"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-neutral-400",
											children: "Delivered live to creators' Bell Icon inside ZetFlix and stored in their notification inbox."
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs font-bold uppercase tracking-wider text-neutral-400",
												children: "Target Recipients"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "grid grid-cols-2 gap-2 sm:grid-cols-4",
												children: [
													{
														id: "single",
														label: "Single Creator"
													},
													{
														id: "selected",
														label: `Selected (${selectedCreatorIds.length})`
													},
													{
														id: "milestone",
														label: "Milestone Group"
													},
													{
														id: "all",
														label: `All Creators (${creators.length})`
													}
												].map((mode) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => setTargetMode(mode.id),
													className: `rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${targetMode === mode.id ? "border-red-500 bg-red-600/20 text-white" : "border-white/10 bg-[#0f0f15] text-neutral-300 hover:bg-white/5"}`,
													children: mode.label
												}, mode.id))
											})]
										}),
										targetMode === "single" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs font-semibold text-neutral-300",
												children: "Choose Creator"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
												value: notifSingleCreatorId,
												onChange: (e) => setNotifSingleCreatorId(e.target.value),
												className: "w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none",
												children: [creators.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
													value: "",
													children: "No creators available"
												}), creators.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
													value: c.id,
													children: [
														c.name,
														" (",
														formatHandle(c.handle),
														") · ",
														c.subscriberCount,
														" subs"
													]
												}, c.id))]
											})]
										}),
										targetMode === "selected" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "rounded-xl border border-white/10 bg-[#0f0f15] p-3 space-y-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-center justify-between",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "text-xs font-semibold text-neutral-300",
													children: [
														"Multi-Selected Creators (",
														selectedCreatorIds.length,
														")"
													]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-2",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => setSelectedCreatorIds(creators.map((c) => c.id)),
														className: "text-xs font-semibold text-sky-400 hover:underline cursor-pointer",
														children: "Select All"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
														type: "button",
														onClick: () => setSelectedCreatorIds([]),
														className: "text-xs font-semibold text-neutral-400 hover:underline cursor-pointer",
														children: "Clear"
													})]
												})]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "max-h-44 overflow-y-auto space-y-1.5 pr-1",
												children: creators.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
													className: "flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 hover:bg-white/5 cursor-pointer",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "flex items-center gap-2 text-xs text-white truncate",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
																type: "checkbox",
																checked: selectedCreatorIds.includes(c.id),
																onChange: () => toggleCreatorSelected(c.id),
																className: "h-3.5 w-3.5 accent-red-600"
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "font-semibold truncate",
																children: c.name
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
																className: "text-neutral-400",
																children: formatHandle(c.handle)
															})
														]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
														className: "text-[11px] text-neutral-400 shrink-0 tabular-nums",
														children: [c.subscriberCount.toLocaleString(), " subs"]
													})]
												}, c.id))
											})]
										}),
										targetMode === "milestone" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs font-semibold text-neutral-300",
												children: "Select Subscriber Milestone Tier"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
												value: notifMilestoneThreshold,
												onChange: (e) => setNotifMilestoneThreshold(Number(e.target.value)),
												className: "w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none",
												children: MILESTONES.filter((m) => m.threshold > 0).map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
													value: m.threshold,
													children: [
														m.label,
														" Subscribers (",
														milestoneCounts[m.threshold] ?? 0,
														" matching creators)"
													]
												}, m.threshold))
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "block text-xs font-semibold text-neutral-400",
												children: "Quick Fill Templates (optional)"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "flex flex-wrap gap-2",
												children: NOTIFICATION_TEMPLATES.map((tpl) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
													type: "button",
													onClick: () => {
														setNotifTitle(tpl.title);
														setNotifMessage(tpl.message);
													},
													className: "rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold text-neutral-300 hover:bg-white/10 transition cursor-pointer",
													children: tpl.label
												}, tpl.label))
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs font-semibold text-neutral-300",
												children: "Notification Title"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: notifTitle,
												onChange: (e) => setNotifTitle(e.target.value),
												placeholder: "Enter Bell notification title...",
												maxLength: 120,
												className: "w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-red-500 focus:outline-none"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs font-semibold text-neutral-300",
												children: "Notification Message"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
												rows: 4,
												value: notifMessage,
												onChange: (e) => setNotifMessage(e.target.value),
												placeholder: "Write your custom message for the creator's Bell Icon...",
												maxLength: 1e3,
												className: "w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-red-500 focus:outline-none"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center justify-between gap-3 pt-1",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "text-xs text-neutral-400 tabular-nums",
												children: [
													"Will notify ",
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "font-bold text-white",
														children: recipientPreviewCount
													}),
													" ",
													"creator",
													recipientPreviewCount === 1 ? "" : "s"
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "submit",
												disabled: sendingNotif || recipientPreviewCount === 0,
												className: "min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-500 transition disabled:opacity-40 cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Send, { className: "h-4 w-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: sendingNotif ? "Sending..." : "Send to Bell Icon" })]
											})]
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "lg:col-span-5 rounded-2xl border border-white/10 bg-[#15151d] p-5 space-y-4",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
										className: "text-base font-extrabold text-white",
										children: "Recent Bell Alerts Sent"
									}), recentNotifications.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-neutral-400",
										children: "No admin bell notifications sent yet."
									}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "max-h-[520px] space-y-2.5 overflow-y-auto pr-1",
										children: recentNotifications.map((item) => {
											const targetCreator = creatorLookup.get(item.userId);
											return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "rounded-xl border border-white/10 bg-[#0f0f15] p-3 space-y-1.5",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-start justify-between gap-2",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
															className: "text-xs font-extrabold text-white",
															children: item.title
														}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: "shrink-0 text-[10px] text-neutral-500",
															children: formatDateTime(item.createdAt)
														})]
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
														className: "text-xs text-neutral-300 leading-relaxed",
														children: item.message
													}),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "flex items-center justify-between pt-1 text-[11px] text-neutral-400",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
															"To:",
															" ",
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
																className: "text-neutral-200",
																children: targetCreator ? `${targetCreator.name} (${formatHandle(targetCreator.handle)})` : item.userId
															})
														] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
															className: item.read ? "text-emerald-400" : "text-amber-400",
															children: item.read ? "Read" : "Unread"
														})]
													})
												]
											}, item.id);
										})
									})]
								})]
							}),
							manageTab === "approvals" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "space-y-4",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex flex-wrap gap-2",
									children: [
										"pending",
										"approved",
										"rejected",
										"all"
									].map((status) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => setApprovalFilter(status),
										className: `min-h-[38px] rounded-xl px-3.5 py-2 text-xs font-bold capitalize transition cursor-pointer ${approvalFilter === status ? "bg-red-600 text-white" : "bg-[#15151d] text-neutral-300 border border-white/10 hover:bg-white/10"}`,
										children: [
											status,
											" (",
											status === "all" ? requests.length : requests.filter((r) => r.status === status).length,
											")"
										]
									}, status))
								}), filteredRequests.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "rounded-2xl border border-dashed border-white/15 bg-[#15151d] p-10 text-center space-y-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, { className: "mx-auto h-10 w-10 text-neutral-500" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "text-sm font-bold text-white",
										children: [
											"No ",
											approvalFilter === "all" ? "" : approvalFilter,
											" membership payment submissions"
										]
									})]
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "grid gap-4 md:grid-cols-2",
									children: filteredRequests.map((reqItem) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-2xl border border-white/10 bg-[#15151d] p-4 space-y-4",
										children: [
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex items-start justify-between gap-3",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "flex items-center gap-3 min-w-0",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MediaImage, {
														src: reqItem.userAvatar,
														alt: reqItem.userName,
														fallbackType: "avatar",
														className: "h-11 w-11 shrink-0 rounded-full object-cover"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
														className: "min-w-0",
														children: [
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
																className: "font-extrabold text-sm text-white truncate",
																children: reqItem.userName
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
																className: "text-xs text-neutral-400 truncate",
																children: [
																	formatHandle(reqItem.userHandle),
																	" · ",
																	reqItem.userEmail
																]
															}),
															/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
																className: "text-[11px] text-neutral-500",
																children: formatDateTime(reqItem.createdAt)
															})
														]
													})]
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
													className: `rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase ${reqItem.status === "approved" ? "bg-emerald-500/20 text-emerald-300" : reqItem.status === "rejected" ? "bg-red-500/20 text-red-300" : "bg-amber-500/20 text-amber-300"}`,
													children: reqItem.status
												})]
											}),
											/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "grid grid-cols-3 gap-2 rounded-xl bg-[#0f0f15] p-3 text-xs",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-neutral-500 block",
														children: "Plan"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
														className: "text-white capitalize",
														children: reqItem.plan
													})] }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-neutral-500 block",
														children: "Amount"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", {
														className: "text-emerald-400 tabular-nums",
														children: ["₹", reqItem.amountInr]
													})] }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
														className: "text-neutral-500 block",
														children: "Billing"
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
														className: "text-white",
														children: reqItem.billingMode === "autopay" ? "Auto-Pay" : `${reqItem.durationDays}d`
													})] })
												]
											}),
											reqItem.screenshotUrl ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "button",
												onClick: () => setLightboxUrl(reqItem.screenshotUrl || null),
												className: "group relative block w-full overflow-hidden rounded-xl border border-white/10 bg-black cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
													src: reqItem.screenshotUrl,
													alt: "Payment Screenshot",
													className: "h-52 w-full object-contain bg-black"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
													className: "absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-lg bg-black/80 px-2.5 py-1 text-xs font-bold text-white border border-white/15",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ZoomIn, { className: "h-3.5 w-3.5" }), "Inspect Full Screenshot"]
												})]
											}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
												className: "rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-neutral-500",
												children: "No payment screenshot attached"
											}),
											reqItem.status === "pending" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "space-y-2.5",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
													type: "text",
													value: reviewNotes[reqItem.id] || "",
													onChange: (e) => setReviewNotes((prev) => ({
														...prev,
														[reqItem.id]: e.target.value
													})),
													placeholder: "Optional verification note / rejection reason...",
													className: "w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3 py-2 text-xs text-white placeholder:text-neutral-500 focus:border-red-500 focus:outline-none"
												}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
													className: "grid grid-cols-2 gap-2.5",
													children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														disabled: reviewingId === reqItem.id,
														onClick: () => void handleReviewRequest(reqItem.id, "approve"),
														className: "min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition disabled:opacity-50 cursor-pointer",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, { className: "h-4 w-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Approve & Blue Tick" })]
													}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
														type: "button",
														disabled: reviewingId === reqItem.id,
														onClick: () => void handleReviewRequest(reqItem.id, "reject"),
														className: "min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-500/40 bg-red-600/15 px-3 py-2.5 text-xs font-bold text-red-300 hover:bg-red-600/25 transition disabled:opacity-50 cursor-pointer",
														children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleX, { className: "h-4 w-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Reject" })]
													})]
												})]
											}) : reqItem.adminNotes ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "rounded-xl bg-[#0f0f15] px-3 py-2 text-xs text-neutral-300",
												children: ["Admin Note: ", reqItem.adminNotes]
											}) : null
										]
									}, reqItem.id))
								})]
							}),
							manageTab === "payment" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid gap-6 lg:grid-cols-12",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
									onSubmit: handleSavePaymentConfig,
									className: "lg:col-span-7 rounded-2xl border border-white/10 bg-[#15151d] p-5 space-y-4",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
											className: "text-base font-extrabold text-white",
											children: "Merchant QR & Payout Details"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
											className: "text-xs text-neutral-400",
											children: "Displayed inside ZetFlix Membership checkout when users scan & pay via UPI."
										})] }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs font-semibold text-neutral-300",
												children: "Recipient Name"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: recipientName,
												onChange: (e) => setRecipientName(e.target.value),
												placeholder: "Merchant / Recipient Name",
												className: "w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs font-semibold text-neutral-300",
												children: "UPI ID"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: upiId,
												onChange: (e) => setUpiId(e.target.value),
												placeholder: "example@okaxis",
												className: "w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs font-semibold text-neutral-300",
												children: "Payout Phone Number"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: phoneNumber,
												onChange: (e) => setPhoneNumber(e.target.value),
												placeholder: "+91 ...",
												className: "w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-1.5",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
												className: "block text-xs font-semibold text-neutral-300",
												children: "QR Code Image URL"
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
												type: "text",
												value: qrCodeUrl,
												onChange: (e) => setQrCodeUrl(e.target.value),
												placeholder: "/uploads/...",
												className: "w-full rounded-xl border border-white/10 bg-[#0f0f15] px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex flex-wrap items-center justify-between gap-3 pt-2",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
												className: "min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-white hover:bg-white/10 transition cursor-pointer",
												children: [
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "h-4 w-4" }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: uploadingQr ? "Uploading QR..." : "Upload New QR Image" }),
													/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
														type: "file",
														accept: "image/*",
														className: "hidden",
														disabled: uploadingQr,
														onChange: (e) => {
															const f = e.target.files?.[0];
															if (f) handleUploadQrImage(f);
														}
													})
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
												type: "submit",
												disabled: savingConfig,
												className: "min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2 text-sm font-bold text-white hover:bg-red-500 transition disabled:opacity-50 cursor-pointer",
												children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "h-4 w-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: savingConfig ? "Saving..." : "Save Payment Settings" })]
											})]
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "lg:col-span-5 rounded-2xl border border-white/10 bg-[#15151d] p-5 flex flex-col items-center justify-center text-center space-y-4",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
											className: "text-sm font-extrabold text-white",
											children: "Live Checkout QR Preview"
										}),
										qrCodeUrl ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "rounded-2xl bg-white p-4 shadow-xl",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
												src: qrCodeUrl,
												alt: "ZetFlix Merchant QR Code",
												className: "h-60 w-60 object-contain"
											})
										}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "flex h-60 w-60 flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#0f0f15] text-neutral-500",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Image, { className: "h-10 w-10 mb-2" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
												className: "text-xs",
												children: "No QR image set"
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "space-y-1 text-xs",
											children: [
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "font-bold text-white",
													children: recipientName || "Recipient Name"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-neutral-400",
													children: upiId || "UPI ID"
												}),
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
													className: "text-neutral-400",
													children: phoneNumber || "Phone Number"
												})
											]
										})
									]
								})]
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("nav", {
				"aria-label": "Admin Mobile Navigation",
				className: "md:hidden fixed bottom-0 left-0 right-0 z-40 h-[calc(58px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-[#0f0f15]/95 backdrop-blur-xl border-t border-white/10 grid grid-cols-5 items-center",
				children: adminNavItems.map((item) => {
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
				className: "fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-3 sm:p-5 overflow-y-auto",
				onClick: () => setPreviewVideo(null),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "w-full max-w-3xl rounded-2xl border border-white/15 bg-[#121218] overflow-hidden shadow-2xl",
					onClick: (e) => e.stopPropagation(),
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "text-sm font-extrabold text-white truncate",
									children: previewVideo.title
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-[11px] text-neutral-400 truncate tabular-nums",
									children: [
										previewVideo.channelName,
										" (",
										formatHandle(previewVideo.channelHandle),
										") ·",
										" ",
										previewVideo.isShort ? "Short" : "Video",
										" · ",
										previewVideo.views.toLocaleString(),
										" views"
									]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setPreviewVideo(null),
								className: "min-h-[36px] min-w-[36px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0",
								"aria-label": "Close video preview",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "h-4 w-4" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "bg-black flex items-center justify-center",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("video", {
								src: previewVideo.videoUrl,
								poster: previewVideo.thumbnailUrl || void 0,
								controls: true,
								autoPlay: true,
								playsInline: true,
								className: "w-full max-h-[58vh] object-contain bg-black"
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "p-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "text-xs text-neutral-300 space-y-0.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: [
									"Category: ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
										className: "text-white",
										children: previewVideo.category
									}),
									" · Visibility: ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
										className: "text-white capitalize",
										children: previewVideo.visibility
									})
								] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: previewVideo.copyrightStatus === "copyrighted" ? "text-red-400 font-semibold" : "text-emerald-400 font-semibold",
									children: previewVideo.copyrightStatus === "copyrighted" ? "Copyright Claim Flagged" : "Copyright Clean · Monetizable"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									disabled: busyVideoId === previewVideo.id,
									onClick: () => void handleToggleCopyright(previewVideo),
									className: `min-h-[38px] rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${previewVideo.copyrightStatus === "copyrighted" ? "bg-emerald-600 text-white hover:bg-emerald-500" : "bg-amber-500 text-black hover:bg-amber-400"}`,
									children: previewVideo.copyrightStatus === "copyrighted" ? "Clear Copyright" : "Flag Copyright"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									disabled: busyVideoId === previewVideo.id,
									onClick: () => void handleDeleteVideo(previewVideo),
									className: "min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-500 cursor-pointer",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "h-3.5 w-3.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Delete Upload" })]
								})]
							})]
						})
					]
				})
			}),
			lightboxUrl && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4",
				onClick: () => setLightboxUrl(null),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-[#121218] p-3",
					onClick: (e) => e.stopPropagation(),
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: () => setLightboxUrl(null),
						className: "absolute right-3 top-3 rounded-xl bg-black/70 p-2 text-white hover:bg-black cursor-pointer",
						"aria-label": "Close screenshot preview",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "h-5 w-5" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
						src: lightboxUrl,
						alt: "Full Payment Screenshot",
						className: "max-h-[82vh] w-auto rounded-xl object-contain"
					})]
				})
			}),
			installGuideOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4",
				onClick: () => setInstallGuideOpen(false),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "w-full max-w-sm rounded-2xl border border-white/15 bg-[#121218] p-5 space-y-4 shadow-2xl",
					onClick: (e) => e.stopPropagation(),
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Smartphone, { className: "h-5 w-5 text-red-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "text-base font-extrabold text-white",
									children: "Install ZetFlix Admin"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setInstallGuideOpen(false),
								className: "rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white cursor-pointer",
								"aria-label": "Close install instructions",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "h-4 w-4" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "space-y-2 text-xs text-neutral-300 leading-relaxed",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: [
									"Open ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono text-white",
										children: "/admin"
									}),
									" directly in your mobile browser (Chrome on Android or Safari on iPhone):"
								] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
										className: "text-white",
										children: "Android (Chrome):"
									}),
									" Tap the ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "⋮ menu" }),
									" → ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Add to Home screen / Install app" }),
									". It creates a separate ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "ZetFlixAdmin" }),
									" app icon."
								] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
										className: "text-white",
										children: "iPhone / iPad (Safari):"
									}),
									" Tap ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Share" }),
									" → ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Add to Home Screen" }),
									"."
								] })
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setInstallGuideOpen(false),
							className: "w-full min-h-[42px] rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white cursor-pointer",
							children: "Got it"
						})
					]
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
// src/admin-main.tsx
if ("serviceWorker" in navigator) window.addEventListener("load", () => {
	navigator.serviceWorker.register("/admin-sw.js", { scope: "/admin" }).catch(() => {});
});
(0, import_client.createRoot)(document.getElementById("root")).render(/* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_react.StrictMode, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ErrorBoundary, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AdminApp, {}) }) }));
