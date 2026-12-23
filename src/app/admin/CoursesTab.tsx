import { useState } from "react";
import { ArrowDown, ArrowUp, FolderPlus, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { publishRecords } from "../../lib/adminApi";
import {
  ALL_LEVELS, arrangeCourses, cleanCategory, cleanCourse, colorBar, COLORS, diffRecords, freeColor, listCategories, moveWithinGroup,
  type Catalog, type Category, type ColorId, type Course, type CourseInput,
} from "../../lib/content";
import { readCatalog } from "../../lib/useContent";
import { DraftPage, useDraft } from "./draft";
import { EditorModal, Empty, Field, iconButton, inputStyle, primaryButton, quietButton } from "./ui";

const publish = (before: Catalog, after: Catalog) =>
  publishRecords("courses", diffRecords(before.courses, after.courses), { categories: after.categories });

const NEW_CATEGORY = "\n new"; // Can't match a real name, because names have their spaces tidied.
type CategoryTask = { edit?: Category; moveIn?: Course };

export function CoursesTab() {
  const draft = useDraft(readCatalog, publish);
  const [editing, setEditing] = useState<{ course?: Course; category?: string } | null>(null);
  const [task, setTask] = useState<CategoryTask | null>(null);
  const [query, setQuery] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const { courses, categories } = draft.value ?? { courses: [], categories: [] };
  const names = categories.map((category) => category.name);
  const search = query.trim().toLowerCase();
  const visible = categories
    .map((category) => ({
      ...category, category, isUsed: courses.some((course) => course.category === category.name),
      items: courses.filter((course) => course.category === category.name && `${course.name} ${course.category} ${course.description}`.toLowerCase().includes(search)),
    }))
    .filter((group) => group.items.length || !search);

  const change = (nextCourses: Course[], nextCategories: Category[] = categories) => {
    const all = listCategories(nextCategories, nextCourses);
    draft.change({ courses: arrangeCourses(nextCourses, all), categories: all });
  };
  /** Goes after the courses already in that category. */
  const moveTo = (course: Course, category: string, nextCategories: Category[] = categories) => {
    change([...courses.filter((item) => item.id !== course.id), { ...course, category }], nextCategories);
    setAnnouncement(`${course.name} moved to ${category}.`);
  };
  const step = (course: Course, by: -1 | 1) => change(moveWithinGroup(courses, course.id, by, (item) => item.category));

  const handleCourse = (input: CourseInput) => {
    const before = editing?.course;
    if (!before) change([...courses, { ...input, id: crypto.randomUUID(), order: 0 }]);
    else if (before.category !== input.category) moveTo({ ...before, ...input }, input.category);
    else change(courses.map((course) => (course.id === before.id ? { ...course, ...input } : course)));
    setEditing(null);
  };
  const handleCategory = (category: Category) => {
    const { edit, moveIn } = task ?? {};
    if (edit) change(courses.map((course) => (course.category === edit.name ? { ...course, category: category.name } : course)), categories.map((item) => (item === edit ? category : item)));
    else if (moveIn) moveTo(moveIn, category.name, [...categories, category]);
    else change(courses, [...categories, category]);
    setTask(null);
  };

  return (
    <DraftPage title="Courses" note="The classes people can add on Build Your Experience." draft={draft} pages={[{ label: "Build Your Experience", path: "/build-schedule/" }]} toPreview={(catalog) => ({ catalog })}>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => setEditing({})} className={primaryButton}><Plus className="h-4 w-4" />Add course</button>
        <button type="button" onClick={() => { setQuery(""); setTask({}); }} className={quietButton}><FolderPlus className="h-4 w-4" />Add category</button>
        <div className="relative min-w-0 flex-1 basis-56 sm:max-w-md">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/55" />
          <input type="search" aria-label="Search courses" placeholder="Search courses" value={query} onChange={(event) => setQuery(event.target.value)} className={`${inputStyle} pl-10`} />
        </div>
      </div>
      <p role="status" className="sr-only">{announcement}</p>
      {!visible.length && <div className="mt-6"><Empty>{search ? <>No courses match &ldquo;{query}&rdquo;.</> : "No courses yet."}</Empty></div>}
      {visible.map((group) => (
        <section key={group.name} aria-label={group.name} className="mt-8">
          <div className="mb-2 flex items-center gap-3">
            <span className={`h-5 w-1.5 shrink-0 ${colorBar(group.color)}`} />
            <h2 className="min-w-0 break-words text-xl font-medium">{group.name}</h2>
            <div className="flex">
              <button type="button" aria-label={`Edit category ${group.name}`} onClick={() => setTask({ edit: group.category })} className={iconButton}><Pencil className="h-4 w-4" /></button>
              {!group.isUsed && <button type="button" aria-label={`Remove category ${group.name}`} onClick={() => change(courses, categories.filter((item) => item !== group.category))} className={iconButton}><Trash2 className="h-4 w-4" /></button>}
            </div>
          </div>
          {!group.items.length && (
            <div className="flex flex-wrap items-center justify-between gap-3 border border-dashed border-white/25 p-4">
              <p className="text-white/75">No courses here yet. Visitors won&apos;t see this category until it has one.</p>
              <button type="button" onClick={() => setEditing({ category: group.name })} className={quietButton}><Plus className="h-4 w-4" />Add course here</button>
            </div>
          )}
          <ul className="divide-y divide-white/10 border border-white/15 empty:hidden">
            {group.items.map((course, index) => (
              <li key={course.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3 pl-4 sm:flex-nowrap">
                <div className="min-w-0 flex-1 basis-full sm:basis-0">
                  <p className="break-words font-medium">{course.name}</p>
                  <p className="text-white/70">{course.duration} min · {course.levels.join(", ")}</p>
                </div>
                <div className="flex w-full items-center justify-end sm:w-auto">
                  <select
                    aria-label={`Move ${course.name} (${course.category}) to another category`}
                    value=""
                    onChange={(event) => (event.target.value === NEW_CATEGORY ? setTask({ moveIn: course }) : moveTo(course, event.target.value))}
                    className={`${inputStyle} mr-auto h-10! w-32! sm:mr-2`}
                  >
                    <option value="" disabled hidden>Move to...</option>
                    {names.filter((name) => name !== course.category).map((name) => <option key={name} value={name}>{name}</option>)}
                    <option value={NEW_CATEGORY}>New category...</option>
                  </select>
                  {!search && <>
                    <button type="button" aria-label={`Move ${course.name} up`} disabled={index === 0} onClick={() => step(course, -1)} className={iconButton}><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" aria-label={`Move ${course.name} down`} disabled={index === group.items.length - 1} onClick={() => step(course, 1)} className={iconButton}><ArrowDown className="h-4 w-4" /></button>
                  </>}
                  <button type="button" aria-label={`Edit ${course.name} (${course.category})`} onClick={() => setEditing({ course })} className={iconButton}><Pencil className="h-4 w-4" /></button>
                  <button type="button" aria-label={`Remove ${course.name} (${course.category})`} onClick={() => change(courses.filter((item) => item.id !== course.id))} className={iconButton}><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {editing && <CourseEditor course={editing.course} startIn={editing.category} categories={names} onDone={handleCourse} onClose={() => setEditing(null)} />}
      {task && <CategoryEditor task={task} categories={categories} onDone={handleCategory} onClose={() => setTask(null)} />}
    </DraftPage>
  );
}

function CategoryEditor({ task, categories, onDone, onClose }: { task: CategoryTask; categories: Category[]; onDone: (category: Category) => void; onClose: () => void }) {
  const others = categories.filter((item) => item !== task.edit);
  const [start] = useState<Category>(() => task.edit ?? { name: "", color: freeColor(others.map((item) => item.color)) });
  const [name, setName] = useState(start.name);
  const [color, setColor] = useState(start.color);
  const [error, setError] = useState<string>();
  const handleSubmit = () => {
    const { value, error: found } = cleanCategory(name, others.map((item) => item.name));
    setError(found);
    if (!found) onDone({ name: value, color });
  };
  return (
    <EditorModal title={task.edit ? "Edit category" : "Add category"} submitLabel="Done" dirty={name !== start.name || color !== start.color} onSubmit={handleSubmit} onClose={onClose}>
      <Field label="Category name" error={error} hint={task.moveIn && `${task.moveIn.name} will move into it.`}>
        {(props) => <input {...props} value={name} onChange={(event) => { setName(event.target.value); setError(undefined); }} className={inputStyle} />}
      </Field>
      <ColorPicker color={color} others={others} onChange={setColor} />
    </EditorModal>
  );
}

function ColorPicker({ color, others, onChange }: { color: ColorId; others: Category[]; onChange: (color: ColorId) => void }) {
  const usedBy = (id: ColorId) => others.filter((item) => item.color === id).map((item) => item.name).join(", ");
  const groups = [
    { label: "Not used yet", colors: COLORS.filter(({ id }) => !usedBy(id)) },
    { label: "Already used", colors: COLORS.filter(({ id }) => usedBy(id)) },
  ].filter((group) => group.colors.length);
  const picked = COLORS.find(({ id }) => id === color);
  return (
    <fieldset>
      <legend className="mb-1.5 font-medium">Color</legend>
      <p aria-live="polite" className="text-white/75">{picked?.label}{usedBy(color) && `, also used by ${usedBy(color)}`}</p>
      {groups.map((group) => (
        <div key={group.label} className="mt-3">
          <p className="mb-2 text-sm text-white/65">{group.label}</p>
          <div className="flex flex-wrap gap-2.5">
            {group.colors.map(({ id, label, bar }) => (
              <label key={id} title={usedBy(id) ? `${label}, used by ${usedBy(id)}` : label} className="relative cursor-pointer">
                <input type="radio" name="category-color" checked={id === color} onChange={() => onChange(id)} aria-label={usedBy(id) ? `${label}, used by ${usedBy(id)}` : label} className="peer sr-only" />
                <span className={`block h-10 w-10 border-4 border-[#0e0e0e] outline-2 outline-transparent hover:outline-white/40 peer-checked:outline-white! ${bar}`} />
              </label>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}

const LENGTHS = Array.from({ length: 16 }, (_, index) => (index + 1) * 15);
const BLANK: CourseInput = { name: "", category: "", levels: [], duration: 60, description: "" };

function CourseEditor({ course, startIn = "", categories, onDone, onClose }: { course?: Course; startIn?: string; categories: string[]; onDone: (input: CourseInput) => void; onClose: () => void }) {
  const [start] = useState<CourseInput>(() => course
    ? { name: course.name, category: course.category, levels: course.levels, duration: course.duration, description: course.description } : { ...BLANK, category: startIn });
  const [isNewCategory, setIsNewCategory] = useState(!categories.length);
  const [form, setForm] = useState(start);
  const [errors, setErrors] = useState<ReturnType<typeof cleanCourse>["errors"]>({});
  const set = <K extends keyof CourseInput>(key: K, value: CourseInput[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };
  const handleSubmit = () => {
    const { value, errors: found } = cleanCourse(form);
    if (isNewCategory) {
      const typed = cleanCategory(form.category, categories);
      if (typed.error) found.category = typed.error;
    }
    setErrors(found);
    if (!Object.keys(found).length) onDone(value);
  };

  return (
    <EditorModal title={course ? `Edit ${course.name}` : "Add course"} submitLabel="Done" dirty={JSON.stringify(form) !== JSON.stringify(start)} onSubmit={handleSubmit} onClose={onClose}>
      <Field label="Name" error={errors.name}>{(props) => <input {...props} value={form.name} onChange={(event) => set("name", event.target.value)} className={inputStyle} />}</Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Category" error={errors.category} hint={isNewCategory ? "Name the new category. It gets a color that isn't used yet." : undefined}>{(props) => isNewCategory
          ? <input {...props} autoFocus={categories.length > 0} value={form.category} onChange={(event) => set("category", event.target.value)} className={inputStyle} />
          : (
            <select {...props} value={form.category} onChange={(event) => { const isNew = event.target.value === NEW_CATEGORY; setIsNewCategory(isNew); set("category", isNew ? "" : event.target.value); }} className={inputStyle}>
              <option value="" disabled hidden>Pick a category</option>
              {categories.map((name) => <option key={name} value={name}>{name}</option>)}
              <option value={NEW_CATEGORY}>New category...</option>
            </select>
          )}
        </Field>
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
