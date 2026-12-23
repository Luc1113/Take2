import { useState } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { publishRecords } from "../../lib/adminApi";
import { ALL_LEVELS, categoryColor, cleanCourse, diffRecords, grouped, moveWithinGroup, type Course, type CourseInput } from "../../lib/content";
import { readCourses } from "../../lib/useContent";
import { DraftPage, useDraft } from "./draft";
import { EditorModal, Empty, Field, iconButton, inputStyle, primaryButton } from "./ui";

const byCategory = (course: Course) => course.category;
const publish = (before: Course[], after: Course[]) => publishRecords("courses", diffRecords(before, after));
/** Keeps each category together, so a new or moved course lands with the rest of its style. */
const inOrder = (courses: Course[]) => grouped(courses, byCategory).flatMap((group) => group.items).map((course, order) => ({ ...course, order }));

export function CoursesTab() {
  const draft = useDraft(readCourses, publish);
  const [editing, setEditing] = useState<Course | "new" | null>(null);
  const [query, setQuery] = useState("");
  const courses = draft.value ?? [];
  const groups = grouped(courses, byCategory);
  const categories = groups.map((group) => group.name);
  const search = query.trim().toLowerCase();
  const visible = groups.map((group) => ({ ...group, items: group.items.filter((course) => `${course.name} ${course.category} ${course.description}`.toLowerCase().includes(search)) })).filter((group) => group.items.length);

  const handleDone = (input: CourseInput) => {
    draft.change(inOrder(editing === "new" || !editing
      ? [...courses, { ...input, id: crypto.randomUUID(), order: 0 }]
      : courses.map((course) => (course.id === editing.id ? { ...course, ...input } : course))));
    setEditing(null);
  };

  return (
    <DraftPage title="Courses" note="The classes people can add on Build Your Experience." draft={draft} pages={[{ label: "Build Your Experience", path: "/build-schedule/" }]} toPreview={(value) => ({ courses: value })}>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => setEditing("new")} className={primaryButton}><Plus className="h-4 w-4" />Add course</button>
        <div className="relative min-w-0 flex-1 sm:max-w-md">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/55" />
          <input type="search" aria-label="Search courses" placeholder="Search courses" value={query} onChange={(event) => setQuery(event.target.value)} className={`${inputStyle} pl-10`} />
        </div>
      </div>
      {!visible.length && <div className="mt-6"><Empty>{courses.length ? <>No courses match &ldquo;{query}&rdquo;.</> : "No courses yet."}</Empty></div>}
      {visible.map((group) => (
        <section key={group.name} className="mt-8">
          <h2 className="mb-3 flex items-center gap-3 text-xl font-medium"><span className={`h-5 w-1.5 ${categoryColor(group.name, categories)}`} />{group.name}</h2>
          <ul className="divide-y divide-white/10 border border-white/15">
            {group.items.map((course, index) => (
              <li key={course.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-3 pl-4 sm:flex-nowrap">
                <div className="min-w-0 flex-1">
                  <p className="break-words font-medium">{course.name}</p>
                  <p className="text-white/70">{course.duration} min · {course.levels.join(", ")}</p>
                </div>
                <div className="flex w-full justify-end sm:w-auto">
                  {!search && <>
                    <button type="button" aria-label={`Move ${course.name} up`} disabled={index === 0} onClick={() => draft.change(inOrder(moveWithinGroup(courses, course.id, -1, byCategory)))} className={iconButton}><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" aria-label={`Move ${course.name} down`} disabled={index === group.items.length - 1} onClick={() => draft.change(inOrder(moveWithinGroup(courses, course.id, 1, byCategory)))} className={iconButton}><ArrowDown className="h-4 w-4" /></button>
                  </>}
                  <button type="button" aria-label={`Edit ${course.name} (${course.category})`} onClick={() => setEditing(course)} className={iconButton}><Pencil className="h-4 w-4" /></button>
                  <button type="button" aria-label={`Remove ${course.name} (${course.category})`} onClick={() => draft.change(inOrder(courses.filter((item) => item.id !== course.id)))} className={iconButton}><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {editing && <CourseEditor course={editing === "new" ? null : editing} categories={categories} onDone={handleDone} onClose={() => setEditing(null)} />}
    </DraftPage>
  );
}

const LENGTHS = Array.from({ length: 16 }, (_, index) => (index + 1) * 15);
const BLANK: CourseInput = { name: "", category: "", levels: [], duration: 60, description: "" };

function CourseEditor({ course, categories, onDone, onClose }: { course: Course | null; categories: string[]; onDone: (input: CourseInput) => void; onClose: () => void }) {
  const [start] = useState<CourseInput>(() => course
    ? { name: course.name, category: course.category, levels: course.levels, duration: course.duration, description: course.description } : BLANK);
  const [form, setForm] = useState(start);
  const [errors, setErrors] = useState<ReturnType<typeof cleanCourse>["errors"]>({});
  const set = <K extends keyof CourseInput>(key: K, value: CourseInput[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };
  const handleSubmit = () => {
    const { value, errors: found } = cleanCourse(form);
    setErrors(found);
    if (!Object.keys(found).length) onDone(value);
  };

  return (
    <EditorModal title={course ? `Edit ${course.name}` : "Add course"} submitLabel="Done" dirty={JSON.stringify(form) !== JSON.stringify(start)} onSubmit={handleSubmit} onClose={onClose}>
      <Field label="Name" error={errors.name}>{(props) => <input {...props} value={form.name} onChange={(event) => set("name", event.target.value)} className={inputStyle} />}</Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Category" error={errors.category} hint="Pick one or type a new one.">{(props) => <>
          <input {...props} list="course-categories" value={form.category} onChange={(event) => set("category", event.target.value)} className={inputStyle} />
          <datalist id="course-categories">{categories.map((name) => <option key={name} value={name} />)}</datalist>
        </>}</Field>
        <Field label="Length" error={errors.duration}>{(props) => (
          <select {...props} value={form.duration} onChange={(event) => set("duration", Number(event.target.value))} className={inputStyle}>
            {LENGTHS.map((minutes) => <option key={minutes} value={minutes}>{minutes} min</option>)}
          </select>
        )}</Field>
      </div>
      <fieldset>
        <legend className="mb-1.5 font-medium">Levels</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {ALL_LEVELS.map((level) => (
            <label key={level} className="flex h-9 items-center gap-2.5">
              <input type="checkbox" checked={form.levels.includes(level)} onChange={(event) => set("levels", event.target.checked ? [...form.levels, level] : form.levels.filter((item) => item !== level))} className="h-5 w-5 accent-red-600" />
              {level}
            </label>
          ))}
        </div>
        {errors.levels && <p className="mt-1.5 text-sm text-red-400">{errors.levels}</p>}
      </fieldset>
      <Field label="Description" error={errors.description}>{(props) => <textarea {...props} rows={5} value={form.description} onChange={(event) => set("description", event.target.value)} className={`${inputStyle} h-auto py-2.5 leading-7`} />}</Field>
    </EditorModal>
  );
}
