import { useEffect, useRef, useState } from "react";
import {
	buildGoogleCalendarUrl,
	type CalendarEvent,
	downloadIcsFile,
	generateIcsContent,
} from "../../utils/calendar";

interface AddToCalendarButtonProps {
	task: CalendarEvent;
	direction?: "up" | "down";
}

export default function AddToCalendarButton({
	task,
	direction = "down",
}: AddToCalendarButtonProps) {
	const [isOpen, setIsOpen] = useState(false);
	const containerRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		function handleClickOutside(event: MouseEvent) {
			if (
				containerRef.current &&
				!containerRef.current.contains(event.target as Node)
			) {
				setIsOpen(false);
			}
		}
		document.addEventListener("mousedown", handleClickOutside);
		return () => {
			document.removeEventListener("mousedown", handleClickOutside);
		};
	}, []);

	if (!task.dueDate) return null;

	const handleGoogleClick = (e: React.MouseEvent) => {
		e.stopPropagation();
		setIsOpen(false);
		const url = buildGoogleCalendarUrl(task);
		if (url) {
			window.open(url, "_blank", "noopener,noreferrer");
		}
	};

	const handleAppleClick = (e: React.MouseEvent) => {
		e.stopPropagation();
		setIsOpen(false);
		const content = generateIcsContent(task);
		if (content) {
			// Safe filename from title
			const sanitizedTitle = task.title
				.replace(/\s+/g, "_")
				.replace(/[^a-zA-Z0-9_]/g, "");
			const filename = `${sanitizedTitle || "task"}.ics`;
			downloadIcsFile(filename, content);
		}
	};

	return (
		<div className="relative inline-block text-left" ref={containerRef}>
			<button
				type="button"
				onClick={(e) => {
					e.stopPropagation();
					setIsOpen(!isOpen);
				}}
				className="text-sm bg-violet-50 text-violet-700 px-3 py-1.5 rounded-lg border border-violet-200 shadow-sm hover:shadow-md hover:from-violet-100 hover:to-violet-200 transition-all active:scale-95 font-bold flex items-center gap-1.5"
			>
				<svg
					className="w-4 h-4 text-violet-700"
					fill="none"
					stroke="currentColor"
					viewBox="0 0 24 24"
					aria-hidden="true"
				>
					<path
						strokeLinecap="round"
						strokeLinejoin="round"
						strokeWidth={2}
						d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
					/>
				</svg>
				<span>Add to calendar</span>
				<svg
					className={`w-3.5 h-3.5 text-violet-600 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
					fill="none"
					stroke="currentColor"
					viewBox="0 0 24 24"
					aria-hidden="true"
				>
					<path
						strokeLinecap="round"
						strokeLinejoin="round"
						strokeWidth={2.5}
						d="M19 9l-7 7-7-7"
					/>
				</svg>
			</button>

			{isOpen && (
				<div
					className={`absolute right-0 w-48 bg-white border border-gray-300 rounded-lg shadow-lg z-50 divide-y divide-gray-100 ${
						direction === "up"
							? "bottom-full mb-1.5 origin-bottom-right"
							: "mt-1.5 origin-top-right"
					}`}
					onClick={(e) => e.stopPropagation()}
					onKeyDown={(e) => e.stopPropagation()}
					role="menu"
					aria-label="Add to Calendar options"
				>
					<div className="py-1" role="none">
						<button
							type="button"
							role="menuitem"
							onClick={handleGoogleClick}
							className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2 font-medium"
						>
							<span className="w-2.5 h-2.5 rounded-full bg-violet-500"></span>
							Google Calendar
						</button>
						<button
							type="button"
							role="menuitem"
							onClick={handleAppleClick}
							className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2 font-medium"
						>
							<span className="w-2.5 h-2.5 rounded-full bg-slate-800"></span>
							Apple / Outlook (.ics)
						</button>
					</div>
				</div>
			)}
		</div>
	);
}
