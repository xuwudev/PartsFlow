import { useState, useMemo } from 'react';
import {
    format,
    startOfMonth,
    endOfMonth,
    startOfWeek,
    endOfWeek,
    eachDayOfInterval,
    isSameMonth,
    isSameDay,
    addMonths,
    subMonths
} from 'date-fns';
import { enUS } from 'date-fns/locale';

interface Task {
    id: string;
    title: string;
    description: string | null;
    status: 'pending' | 'in_progress' | 'completed' | 'cancelled' | 'on_hold';
    priority: 'low' | 'medium' | 'high' | 'critical';
    due_date: string | null;
    assignee: { userId: string; name: string | null; email: string };
}

interface WorkerTaskCalendarViewProps {
    tasks: Task[];
    onWorkerClick: (userId: string) => void;
}

export function WorkerTaskCalendarView({ tasks, onWorkerClick }: WorkerTaskCalendarViewProps) {
    const [currentMonth, setCurrentMonth] = useState(new Date());

    const days = useMemo(() => {
        const monthStart = startOfMonth(currentMonth);
        const monthEnd = endOfMonth(monthStart);
        const startDate = startOfWeek(monthStart, { weekStartsOn: 0 }); // Sunday start
        const endDate = endOfWeek(monthEnd, { weekStartsOn: 0 });

        return eachDayOfInterval({
            start: startDate,
            end: endDate,
        });
    }, [currentMonth]);

    const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
    const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
    const goToToday = () => setCurrentMonth(new Date());

    const getWorkerGroupsForDay = (day: Date) => {
        const dayTasks = tasks.filter((task) => {
            if (!task.due_date || task.status === 'cancelled') return false;
            return isSameDay(new Date(task.due_date), day);
        });

        // Group by worker
        const workerMap = new Map<string, { worker: Task['assignee']; count: number }>();
        dayTasks.forEach(task => {
            const assignee = task.assignee;
            if (!assignee) return;
            const existing = workerMap.get(assignee.userId) || { worker: assignee, count: 0 };
            existing.count += 1;
            workerMap.set(assignee.userId, existing);
        });

        return Array.from(workerMap.values());
    };

    const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    return (
        <div className="flex flex-col flex-1 bg-white rounded-xl shadow-lg border border-gray-300 overflow-hidden min-h-0">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-300 bg-gray-50 shrink-0">
                <div className="flex items-center gap-4">
                    <div className="flex items-center bg-white rounded-lg border border-gray-300 shadow-sm p-1">
                        <button
                            onClick={prevMonth}
                            className="p-1.5 bg-violet-50 from-white to-gray-50 border border-gray-300 rounded-md shadow-sm hover:shadow-md hover:bg-gray-100 text-gray-600 hover:text-violet-600"
                            title="Previous month"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M15 19l-7-7 7-7" />
                            </svg>
                        </button>

                        <div className="flex items-center justify-center bg-violet-50 from-gray-50 to-white px-6 py-1 -300">
                            <h2 className="text-lg font-semibold text-gray-800 capitalize min-w-[180px] text-center tracking-tight">
                                {format(currentMonth, 'LLLL yyyy', { locale: enUS })}
                            </h2>
                        </div>

                        <button
                            onClick={nextMonth}
                            className="p-1.5 bg-violet-50 from-white to-gray-50 border border-gray-300 rounded-md shadow-sm hover:shadow-md hover:bg-gray-100 text-gray-600 hover:text-violet-600"
                            title="Next month"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 5l7 7-7 7" />
                            </svg>
                        </button>
                    </div>

                    <button
                        onClick={goToToday}
                        className="px-4 py-2 text-sm font-semibold bg-violet-50 from-white to-gray-50 border border-gray-300 rounded-lg shadow-sm hover:shadow-md hover:bg-gray-100 text-gray-700 border-b-2"
                    >
                        Today
                    </button>
                </div>

                <div className="text-xs text-gray-500 font-medium">
                    Team workload
                </div>
            </div>

            {/* Calendar Grid */}
            <div className="flex-1 flex flex-col min-h-0">
                <div className="grid grid-cols-7 border-b border-gray-300 bg-gray-100/50 shrink-0">
                    {weekDays.map(day => (
                        <div key={day} className="py-2 text-center text-[10px] font-bold text-gray-500 uppercase tracking-wider border-r border-gray-300 last:border-r-0">
                            {day}
                        </div>
                    ))}
                </div>

                <div className="grid grid-cols-7 flex-1 min-h-0 border-t border-gray-300">
                    {days.map((day, idx) => {
                        const workerGroups = getWorkerGroupsForDay(day);
                        const isToday = isSameDay(day, new Date());
                        const isCurrentMonth = isSameMonth(day, currentMonth);
                        const totalTasks = workerGroups.reduce((acc, curr) => acc + curr.count, 0);

                        return (
                            <div
                                key={day.toString()}
                                className={`min-h-[100px] p-2 border-r border-b border-gray-300 group transition-colors flex flex-col items-stretch
                                    ${!isCurrentMonth ? 'bg-gray-50/50 text-gray-400' : 'bg-white'} 
                                    ${idx % 7 === 6 ? 'border-r-0' : ''}
                                    ${isToday ? 'bg-violet-50/20 shadow-inner' : ''}
                                    hover:bg-gray-50
                                `}
                            >
                                <div className="flex justify-between items-start mb-1">
                                    <span className={`text-sm font-semibold w-7 h-7 flex items-center justify-center rounded-full
                                        ${isToday ? 'bg-violet-600 text-white shadow-sm' : 'text-gray-700'}
                                    `}>
                                        {format(day, 'd')}
                                    </span>
                                    {totalTasks > 0 && (
                                        <span className="text-[10px] font-bold text-violet-600 bg-violet-100 px-1.5 rounded-md" title="Total tasks">
                                            ∑ {totalTasks}
                                        </span>
                                    )}
                                </div>

                                <div className="space-y-1 mt-1 overflow-y-auto max-h-[110px] scrollbar-thin">
                                    {workerGroups.map(group => (
                                        <div
                                            key={group.worker.userId}
                                            onClick={() => onWorkerClick(group.worker.userId)}
                                            className="px-2 py-1 rounded-md text-[10px] leading-tight border border-violet-200 shadow-sm cursor-pointer hover:shadow-md truncate font-medium bg-violet-50 from-violet-50 to-violet-100 text-violet-800 flex justify-between items-center gap-1"
                                            title={group.worker.name || group.worker.email}
                                        >
                                            <p className="font-bold truncate">{group.worker.name || group.worker.email}</p>
                                            <span className="text-[10px] bg-white px-1.5 rounded text-violet-600 font-bold border border-violet-200 shadow-xs shrink-0">{group.count}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
