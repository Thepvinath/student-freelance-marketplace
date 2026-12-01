import { useEffect, useMemo, useState } from 'react'
import ApplicationCenter, { ApplyJobModal } from './ApplicationCenter.jsx'
import ProfilePage from './ProfilePage.jsx'
import AdminPanel from './AdminPanel.jsx'
import { TypeBadge } from './JobBadges.jsx'
import Icon from './Icon.jsx'
import NotificationBell from './NotificationBell.jsx'
import { DayBar, TimeRangeField } from './TimeRange.jsx'
import JobDetailPage, { CompanyLogo, DeadlinePill } from './JobDetail.jsx'
import {
  ALL_AREAS, CITIES, EMPLOYMENT_TYPES, PROVINCES, SALARY_UNITS, SHIFTS, SORTS, areaOf, employerNameOf, employmentTypeOf,
  fitsWindow, hasOldDistrict, hasWorkTime, hhmm, industryLook, isoToday, normalizeAddress, periodOf, postedAgo,
  salaryLabel, sortJobs, splitLocation, toMinutes, workTimeLabel,
} from './jobUtils.js'

// Sprint 6: số tin mỗi trang
const PAGE_SIZE = 10

// Sprint 6: trang chi tiết có đường dẫn riêng /viec-lam/123 để chia sẻ
function jobIdFromPath() {
  const match = /^\/viec-lam\/(\d+)\/?$/.exec(window.location.pathname)
  return match ? Number(match[1]) : null
}

const EMPTY_JOB = {
  title: '',
  description: '',
  requirements: '',
  benefits: '',
  vacancies: '1',
  applicationDeadline: '',
  industry: '',
  location: '',
  province: '',
  locationDetail: '',
  employmentType: '',
  salaryUnit: '',
  salaryMin: '',
  salaryMax: '',
  workSchedule: '',
  startTime: '',
  endTime: '',
}

function friendlyError(status) {
  if (status === 400) return 'Dữ liệu chưa hợp lệ. Kiểm tra lại các ô đã nhập.'
  if (status === 401) return 'Phiên đăng nhập đã hết hạn. Đăng xuất rồi đăng nhập lại.'
  if (status === 403) return 'Tài khoản của bạn không có quyền thực hiện thao tác này.'
  if (status === 404) return 'Không tìm thấy tin tuyển dụng hoặc tin không thuộc tài khoản của bạn.'
  if (status === 409) return 'Trạng thái công việc không cho phép thao tác này.'
  return `Yêu cầu thất bại (HTTP ${status}). Hãy thử lại.`
}

async function callApi(path, { method = 'GET', token, body, signal } = {}) {
  const response = await fetch(path, {
    method,
    signal,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  if (!response.ok) throw new Error(friendlyError(response.status))
  if (response.status === 204) return null
  return response.json()
}

// FR-09: OPEN → FILLED → COMPLETED
const JOB_STATUS = {
  OPEN: { label: 'Đang tuyển', className: 'status-open' },
  FILLED: { label: 'Đã đủ người', className: 'status-filled' },
  COMPLETED: { label: 'Hoàn thành', className: 'status-completed' },
}

function statusOf(job) {
  return JOB_STATUS[job.jobStatus] || { label: job.jobStatus, className: 'status-filled' }
}

// FR-12: trạng thái duyệt tin (nhà tuyển dụng thấy ở "Tin của tôi")
const MODERATION = {
  PENDING: { label: 'Chờ duyệt', className: 'mod-pending' },
  APPROVED: { label: 'Đã duyệt', className: 'mod-approved' },
  REJECTED: { label: 'Bị từ chối', className: 'mod-rejected' },
}

// Khu vực: 6 thành phố trực thuộc trung ương + 28 tỉnh; kèm số việc đang tuyển
function AreaOptions({ counts }) {
  const label = (name) => (counts.get(name) ? `${name} (${counts.get(name)})` : name)
  return (
    <>
      <optgroup label="Thành phố trực thuộc trung ương">{CITIES.map((name) => <option key={name} value={name}>{label(name)}</option>)}</optgroup>
      <optgroup label="Tỉnh">{PROVINCES.map((name) => <option key={name} value={name}>{label(name)}</option>)}</optgroup>
    </>
  )
}

function scrollToId(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

// Tin đăng trong 3 ngày gần nhất
function isNew(job) {
  const created = Date.parse(job.createdAt || '')
  return Number.isFinite(created) && Date.now() - created < 3 * 24 * 3600 * 1000
}

function IndustryBadge({ industry, size = 'md' }) {
  const look = industryLook(industry)
  return <span className={`industry-badge tone-${look.tone} ${size}`}><Icon name={look.icon} size={size === 'lg' ? 26 : size === 'sm' ? 18 : 22} /></span>
}

function JobCard({ job, onOpen, onApply, showActions, onEdit, onFill, onComplete, busy, applyLabel }) {
  const isOpen = job.jobStatus === 'OPEN'
  const company = employerNameOf(job)
  return (
    <article className="job-card">
      <CompanyLogo name={company} />
      <div className="job-main">
        <div className="job-title-row">
          <h3><a className="job-title-link" href={`/viec-lam/${job.id}`} onClick={(event) => { event.preventDefault(); onOpen(job) }}>{job.title}</a></h3>
          <TypeBadge job={job} />
          {/* Tin của tôi: tin đã duyệt hiện trạng thái tuyển; tin chưa duyệt / bị từ chối hiện trạng thái duyệt */}
          {showActions && (job.moderationStatus === 'PENDING' || job.moderationStatus === 'REJECTED')
            ? <span className={`mod-pill ${MODERATION[job.moderationStatus].className}`}>{MODERATION[job.moderationStatus].label}</span>
            : showActions && <span className={`status-pill ${statusOf(job).className}`}>{statusOf(job).label}</span>}
          {!showActions && isNew(job) && <span className="new-pill">Mới</span>}
        </div>
        {showActions && job.moderationStatus === 'PENDING' && <p className="mod-note pending">Tin đang chờ Quản trị viên duyệt, sinh viên chưa nhìn thấy tin này.</p>}
        {showActions && job.moderationStatus === 'REJECTED' && <p className="mod-note rejected"><strong>Lý do từ chối:</strong> {job.moderationNote || 'Không ghi lý do.'} Sửa tin rồi lưu để gửi duyệt lại.</p>}
        <p className="job-company">{company}</p>
        <p className="job-meta">
          <span className="industry-tag">{job.industry}</span>
          <span><Icon name="pin" size={15} />{job.location}</span>
          <span><Icon name="calendar" size={15} />Đăng {postedAgo(job.createdAt).toLocaleLowerCase('vi-VN')}</span>
        </p>
        <p className="job-description">{job.description}</p>
        <p className="job-schedule"><Icon name="clock" size={14} />{job.workSchedule}</p>
        {showActions && isOpen && (
          <div className="job-owner-actions">
            <button type="button" className="text-button" disabled={busy} onClick={() => onEdit(job)}>{job.moderationStatus === 'REJECTED' ? 'Sửa và gửi duyệt lại' : 'Chỉnh sửa'}</button>
            {job.moderationStatus === 'APPROVED' && <button type="button" className="text-button warn" disabled={busy} onClick={() => onFill(job)}>Đánh dấu đủ người</button>}
          </div>
        )}
        {showActions && job.jobStatus === 'FILLED' && (
          <div className="job-owner-actions">
            <button type="button" className="text-button complete" disabled={busy} onClick={() => onComplete(job)}>Đánh dấu hoàn thành</button>
          </div>
        )}
      </div>
      <div className="job-side">
        <div className={`job-time period-text-${periodOf(job)}`}>
          <Icon name="clock" size={15} />
          <strong>{workTimeLabel(job)}</strong>
        </div>
        <DayBar from={job.startTime} to={job.endTime} period={periodOf(job)} />
        <p className="job-salary">{salaryLabel(job)}</p>
        <DeadlinePill job={job} />
        {!showActions && (
          <button type="button" className="apply-button" onClick={() => onApply(job)}>{applyLabel}</button>
        )}
      </div>
    </article>
  )
}

function JobForm({ initial, saving, serverError, onCancel, onSave }) {
  const [values, setValues] = useState(initial)
  const [flexible, setFlexible] = useState(Boolean(initial.id) && !initial.startTime)
  const [error, setError] = useState('')

  function update(event) {
    const { name, value } = event.target
    setValues((current) => {
      const next = { ...current, [name]: value }
      // Chọn loại hình mà chưa chọn đơn vị thù lao → gợi ý /tháng cho toàn thời gian, /giờ cho bán thời gian
      if (name === 'employmentType' && !current.salaryUnit) next.salaryUnit = value === 'FULL_TIME' ? 'MONTH' : 'HOUR'
      return next
    })
  }

  function submit(event) {
    event.preventDefault()
    if (!values.employmentType) {
      setError('Chọn loại hình công việc: Bán thời gian hoặc Toàn thời gian.')
      return
    }
    if (!values.province) {
      setError('Chọn tỉnh, thành phố nơi làm việc.')
      return
    }
    // Sprint 6: thống nhất địa chỉ theo đơn vị hành chính mới (không còn quận, huyện)
    if (hasOldDistrict(values.locationDetail)) {
      setError('Địa chỉ cụ thể ghi theo phường, xã mới (từ 01/7/2025 không còn quận, huyện). Ví dụ: 12 Lê Lợi, Phường Sài Gòn.')
      return
    }
    const vacancies = Number(values.vacancies)
    if (!Number.isInteger(vacancies) || vacancies < 1 || vacancies > 999) {
      setError('Số lượng cần tuyển từ 1 đến 999 người.')
      return
    }
    if (!values.applicationDeadline || values.applicationDeadline < isoToday()) {
      setError('Chọn hạn nộp hồ sơ từ hôm nay trở đi.')
      return
    }
    const salaryMin = Number(values.salaryMin)
    const salaryMax = Number(values.salaryMax)
    if (!Number.isFinite(salaryMin) || !Number.isFinite(salaryMax) || salaryMin < 0 || salaryMin > salaryMax) {
      setError('Thù lao tối đa phải lớn hơn hoặc bằng thù lao tối thiểu.')
      return
    }
    if (!flexible) {
      if (!values.startTime || !values.endTime) {
        setError('Chọn giờ bắt đầu và giờ kết thúc, hoặc đánh dấu "Giờ linh hoạt".')
        return
      }
      if (toMinutes(values.endTime) <= toMinutes(values.startTime)) {
        setError('Giờ kết thúc phải sau giờ bắt đầu.')
        return
      }
    }
    setError('')
    const detail = normalizeAddress(values.locationDetail)
    onSave({
      title: values.title.trim(),
      description: values.description.trim(),
      requirements: values.requirements.trim(),
      benefits: values.benefits.trim(),
      vacancies,
      applicationDeadline: values.applicationDeadline,
      industry: values.industry.trim(),
      location: detail ? `${detail}, ${values.province}` : values.province,
      employmentType: values.employmentType,
      salaryUnit: values.salaryUnit,
      workSchedule: values.workSchedule.trim(),
      salaryMin,
      salaryMax,
      startTime: flexible ? null : values.startTime,
      endTime: flexible ? null : values.endTime,
    })
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onCancel()
    }}>
      <section className="job-modal" role="dialog" aria-modal="true" aria-labelledby="job-form-title">
        <div className="modal-heading">
          <h2 id="job-form-title">{initial.id ? 'Chỉnh sửa tin tuyển dụng' : 'Đăng tin tuyển dụng'}</h2>
          <button type="button" aria-label="Đóng" onClick={onCancel} disabled={saving} className="close-button"><Icon name="close" size={18} /></button>
        </div>
        <form onSubmit={submit} className="job-edit-form">
          <div className="field"><label htmlFor="job-title">Tên công việc</label><input id="job-title" name="title" value={values.title} onChange={update} maxLength={200} required placeholder="Ví dụ: Phục vụ quán cà phê ca chiều" /></div>
          <div className="field"><label htmlFor="job-desc">Mô tả công việc</label><textarea id="job-desc" name="description" value={values.description} onChange={update} required rows={4} placeholder={'Đón khách, ghi món và phục vụ đồ uống.\nDọn bàn sau khi khách về.'} /><small>Công việc hằng ngày, mỗi ý một dòng.</small></div>
          <div className="field"><label htmlFor="job-req">Yêu cầu ứng viên</label><textarea id="job-req" name="requirements" value={values.requirements} onChange={update} rows={3} maxLength={5000} placeholder={'Làm được tối thiểu 4 buổi/tuần.\nChưa có kinh nghiệm sẽ được hướng dẫn.'} /></div>
          <div className="field"><label htmlFor="job-benefit">Quyền lợi</label><textarea id="job-benefit" name="benefits" value={values.benefits} onChange={update} rows={3} maxLength={5000} placeholder={'Được đào tạo tuần đầu.\nĐồ uống miễn phí trong ca.'} /></div>
          <div className="form-two-cols">
            <div className="field"><label htmlFor="job-vacancies">Số lượng cần tuyển</label><input id="job-vacancies" name="vacancies" type="number" min="1" max="999" step="1" value={values.vacancies} onChange={update} required /></div>
            <div className="field"><label htmlFor="job-deadline">Hạn nộp hồ sơ</label><input id="job-deadline" name="applicationDeadline" type="date" min={isoToday()} value={values.applicationDeadline} onChange={update} required /></div>
          </div>
          <fieldset className="type-picker">
            <legend>Loại hình công việc <span className="required-mark">*</span></legend>
            {Object.entries(EMPLOYMENT_TYPES).map(([key, item]) => (
              <label key={key} className={`type-option type-${key === 'FULL_TIME' ? 'full' : 'part'} ${values.employmentType === key ? 'checked' : ''}`}>
                <input type="radio" name="employmentType" value={key} checked={values.employmentType === key} onChange={update} required />
                <strong>{item.label}</strong>
                <small>{key === 'FULL_TIME' ? 'Làm cả ngày, ví dụ 08:00 – 17:00, thứ Hai – thứ Sáu' : 'Làm theo ca, vài giờ mỗi ngày'}</small>
              </label>
            ))}
          </fieldset>
          <div className="form-two-cols">
            <div className="field"><label htmlFor="job-province">Tỉnh, thành phố</label>
              <select id="job-province" name="province" value={values.province} onChange={update} required>
                <option value="">Chọn tỉnh, thành phố</option>
                <AreaOptions counts={new Map()} />
              </select>
            </div>
            <div className="field"><label htmlFor="job-location">Địa chỉ cụ thể</label><input id="job-location" name="locationDetail" value={values.locationDetail} onChange={update} maxLength={150} placeholder="12 Lê Lợi, Phường Sài Gòn" /><small>Ghi theo phường, xã mới, không ghi quận, huyện.</small></div>
            <div className="field"><label htmlFor="job-industry">Ngành nghề</label><input id="job-industry" name="industry" value={values.industry} onChange={update} maxLength={100} required placeholder="Dịch vụ ăn uống" /></div>
            <div className="field"><label htmlFor="job-unit">Tính thù lao</label>
              <select id="job-unit" name="salaryUnit" value={values.salaryUnit} onChange={update} required>
                <option value="">Chọn: theo giờ, buổi hoặc tháng</option>
                {Object.entries(SALARY_UNITS).map(([key, unit]) => <option key={key} value={key}>{unit.label} ({unit.suffix})</option>)}
              </select>
            </div>
            <div className="field"><label htmlFor="job-min">Thù lao tối thiểu (VNĐ{SALARY_UNITS[values.salaryUnit]?.suffix || ''})</label><input id="job-min" name="salaryMin" type="number" min="0" max="9999999999.99" step="0.01" value={values.salaryMin} onChange={update} required placeholder={(SALARY_UNITS[values.salaryUnit] || SALARY_UNITS.HOUR).example[0]} /></div>
            <div className="field"><label htmlFor="job-max">Thù lao tối đa (VNĐ{SALARY_UNITS[values.salaryUnit]?.suffix || ''})</label><input id="job-max" name="salaryMax" type="number" min="0" max="9999999999.99" step="0.01" value={values.salaryMax} onChange={update} required placeholder={(SALARY_UNITS[values.salaryUnit] || SALARY_UNITS.HOUR).example[1]} /></div>
          </div>
          {!initial.id && <p className="form-hint">Tin mới được Quản trị viên duyệt trước khi hiển thị cho sinh viên.</p>}
          {initial.id && initial.moderationStatus === 'APPROVED' && <p className="form-hint">Sau khi lưu, tin sẽ tạm ẩn và chờ Quản trị viên duyệt lại.</p>}
          <div className="field">
            <span className="field-label" id="job-time-label">Khung giờ làm việc</span>
            <div className="time-field-row">
              <TimeRangeField id="job-time" value={{ from: flexible ? '' : values.startTime, to: flexible ? '' : values.endTime }} anyLabel="--:--" onChange={(range) => { setFlexible(false); setValues((current) => ({ ...current, startTime: range.from, endTime: range.to })) }} />
              <label className="check-inline"><input type="checkbox" checked={flexible} onChange={(event) => setFlexible(event.target.checked)} />Giờ linh hoạt</label>
            </div>
            <small>Sinh viên lọc việc theo khung giờ này. Chưa hỗ trợ ca qua nửa đêm.</small>
          </div>
          <div className="field"><label htmlFor="job-hours">Ngày làm và ghi chú lịch</label><input id="job-hours" name="workSchedule" value={values.workSchedule} onChange={update} maxLength={255} required placeholder="Thứ Hai – thứ Sáu, 4 buổi/tuần" /></div>
          {(error || serverError) && <p className="form-error" role="alert">{error || serverError}</p>}
          <div className="modal-actions">
            <button type="button" className="outline-button" onClick={onCancel} disabled={saving}>Hủy</button>
            <button type="submit" className="primary-button" disabled={saving}>{saving ? 'Đang gửi...' : initial.id ? 'Lưu và gửi duyệt' : 'Gửi tin để duyệt'}</button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default function JobMarketplace({ session, intent, flash, onRequestAuth, onLogout, onProfileSaved }) {
  const signedIn = Boolean(session)
  const employer = session?.role === 'EMPLOYER'
  const student = session?.role === 'STUDENT'
  const admin = session?.role === 'ADMIN'
  const [view, setView] = useState(admin ? 'admin' : 'home')
  const [allJobs, setAllJobs] = useState([])
  const [mine, setMine] = useState([])
  const [query, setQuery] = useState('')
  const [industry, setIndustry] = useState('all')
  const [location, setLocation] = useState('all')
  const [jobType, setJobType] = useState('all')
  const [minSalary, setMinSalary] = useState('')
  const [salaryUnit, setSalaryUnit] = useState('HOUR')
  const [window_, setWindow] = useState({ from: '', to: '' })
  const [includeFlexible, setIncludeFlexible] = useState(true)
  const [jobId, setJobId] = useState(jobIdFromPath)
  const [fetched, setFetched] = useState({ id: null, job: null, error: '' })
  const [sort, setSort] = useState('newest')
  const [applying, setApplying] = useState(() => (intent?.type === 'apply' && student ? intent.job : null))
  const [editing, setEditing] = useState(() => (intent?.type === 'post' && employer ? { ...EMPTY_JOB } : null))
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(flash || '')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    async function loadJobs() {
      try {
        const [publicJobs, ownJobs] = await Promise.all([
          callApi('/api/jobs', { signal: controller.signal }),
          employer ? callApi('/api/jobs/mine', { token: session.accessToken, signal: controller.signal }) : Promise.resolve([]),
        ])
        if (controller.signal.aborted) return
        setAllJobs(publicJobs)
        setMine(ownJobs)
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof TypeError ? 'Không kết nối được Spring Boot ở cổng 8080.' : err.message)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    loadJobs()
    return () => controller.abort()
  }, [employer, refreshKey, session?.accessToken])

  // Nút Back / Forward của trình duyệt
  useEffect(() => {
    const onPop = () => setJobId(jobIdFromPath())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // Trang chi tiết: lấy tin trong danh sách đã tải; mở thẳng link chia sẻ thì gọi /api/jobs/{id}
  const listedJob = jobId ? allJobs.find((job) => job.id === jobId) || mine.find((job) => job.id === jobId) : null
  useEffect(() => {
    if (!jobId || loading || listedJob || fetched.id === jobId) return
    const controller = new AbortController()
    async function loadJob() {
      try {
        const job = await callApi(`/api/jobs/${jobId}`, { signal: controller.signal })
        if (!controller.signal.aborted) setFetched({ id: jobId, job, error: '' })
      } catch (err) {
        if (!controller.signal.aborted) setFetched({ id: jobId, job: null, error: err instanceof TypeError ? 'Không kết nối được máy chủ.' : '' })
      }
    }
    loadJob()
    return () => controller.abort()
  }, [jobId, loading, listedJob, fetched.id])
  const detailJob = listedJob || (fetched.id === jobId ? fetched.job : null)
  const detailLoading = Boolean(jobId) && !detailJob && (loading || fetched.id !== jobId)

  useEffect(() => {
    document.title = detailJob
      ? `${detailJob.title} – ${employerNameOf(detailJob)} | Student Freelance`
      : 'Student Freelance Marketplace – Việc làm cho sinh viên'
  }, [detailJob])

  function openJob(job) {
    window.history.pushState({ fromList: true }, '', `/viec-lam/${job.id}`)
    setJobId(job.id)
    window.scrollTo({ top: 0 })
  }

  function leaveJob() {
    if (window.history.state?.fromList) {
      window.history.back()
      return
    }
    window.history.pushState({}, '', '/')
    setJobId(null)
  }

  const list = view === 'mine' && employer ? mine : allJobs
  const industries = useMemo(() => {
    const counts = new Map()
    allJobs.forEach((job) => counts.set(job.industry, (counts.get(job.industry) || 0) + 1))
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'vi'))
  }, [allJobs])
  // Khu vực ngoài danh sách 34 tỉnh, thành (ví dụ dữ liệu cũ ghi sai) vẫn lọc được
  const otherAreas = useMemo(() => [...new Set(list.map((j) => areaOf(j.location)).filter((a) => a && !ALL_AREAS.includes(a)))], [list])

  // FR-06: từ khóa, ngành nghề, khu vực, mức lương tối thiểu + Sprint 4: khung giờ rảnh.
  const salaryFloor = Number(minSalary)
  const windowValid = !window_.from || !window_.to || toMinutes(window_.to) > toMinutes(window_.from)
  const visible = useMemo(() => list.filter((job) => {
    const haystack = `${job.title} ${job.employerName || ''} ${job.description} ${job.industry} ${job.location}`.toLocaleLowerCase('vi-VN')
    return haystack.includes(query.toLocaleLowerCase('vi-VN').trim())
      && (industry === 'all' || job.industry === industry)
      && (location === 'all' || areaOf(job.location) === location)
      && (jobType === 'all' || employmentTypeOf(job) === jobType)
      // Thù lao tối thiểu chỉ so sánh các tin cùng đơn vị (giờ với giờ, tháng với tháng)
      && (!(salaryFloor > 0) || ((job.salaryUnit || 'HOUR') === salaryUnit && Number(job.salaryMax) >= salaryFloor))
      && (!windowValid || fitsWindow(job, window_.from, window_.to, includeFlexible))
  }), [list, query, industry, location, jobType, salaryFloor, salaryUnit, window_, includeFlexible, windowValid])
  // Sprint 6: sắp xếp và phân trang; đổi bộ lọc / cách sắp xếp thì về trang 1
  const sorted = useMemo(() => sortJobs(visible, sort), [visible, sort])
  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE))
  const filterKey = JSON.stringify([view, query, industry, location, jobType, minSalary, salaryUnit, window_, includeFlexible, sort])
  const [paging, setPaging] = useState({ key: filterKey, page: 1 })
  const page = paging.key === filterKey ? Math.min(paging.page, pageCount) : 1
  const pageJobs = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  function goPage(next) {
    setPaging({ key: filterKey, page: next })
    if (view === 'home') scrollToId('jobs')
    else window.scrollTo({ top: 0 })
  }
  const filtersActive = Boolean(query.trim()) || industry !== 'all' || location !== 'all' || jobType !== 'all' || salaryFloor > 0 || Boolean(window_.from)
  const typeCounts = { PART_TIME: allJobs.filter((job) => employmentTypeOf(job) === 'PART_TIME').length, FULL_TIME: allJobs.filter((job) => employmentTypeOf(job) === 'FULL_TIME').length }
  const shiftCounts = SHIFTS.map((shift) => ({ ...shift, count: allJobs.filter((job) => hasWorkTime(job) && fitsWindow(job, shift.from, shift.to, false)).length }))
  const flexibleCount = allJobs.filter((job) => !hasWorkTime(job)).length
  const employerCount = new Set(allJobs.map((job) => job.employerId)).size
  const areaCounts = useMemo(() => {
    const counts = new Map()
    allJobs.forEach((job) => { const a = areaOf(job.location); if (a) counts.set(a, (counts.get(a) || 0) + 1) })
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [allJobs])
  const areaCountMap = useMemo(() => new Map(areaCounts), [areaCounts])
  // So sánh cùng đơn vị: lấy các việc trả theo giờ
  const topPaid = useMemo(() => allJobs.filter((job) => (job.salaryUnit || 'HOUR') === 'HOUR').sort((a, b) => Number(b.salaryMax) - Number(a.salaryMax)).slice(0, 3), [allJobs])
  // Bảng "ca làm trong ngày": các ca có giờ cố định, sắp theo giờ bắt đầu
  const dayBoard = useMemo(() => allJobs.filter(hasWorkTime).sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime)).slice(0, 4), [allJobs])

  function clearFilters() {
    setQuery('')
    setIndustry('all')
    setLocation('all')
    setJobType('all')
    setMinSalary('')
    setWindow({ from: '', to: '' })
    setIncludeFlexible(true)
  }

  function go(next) {
    setView(next)
    if (jobId) {
      window.history.pushState({}, '', '/')
      setJobId(null)
    }
    setError('')
    setNotice('')
    if (next !== 'home') clearFilters()
    window.scrollTo({ top: 0 })
  }

  function refresh() {
    setLoading(true)
    setError('')
    setRefreshKey((current) => current + 1)
  }

  function pickShift(from, to, flexibleOnly = false) {
    if (view !== 'home' || jobId) go('home')
    setWindow(flexibleOnly ? { from: '', to: '' } : { from, to })
    setIncludeFlexible(true)
    if (flexibleOnly) setQuery('')
    setTimeout(() => scrollToId('jobs'), 0)
  }

  function pickIndustry(name) {
    setIndustry(name)
    setTimeout(() => scrollToId('jobs'), 0)
  }

  function apply(job) {
    if (!signedIn) {
      onRequestAuth({ mode: 'login', reason: `Đăng nhập bằng tài khoản sinh viên để ứng tuyển “${job.title}”.`, intent: { type: 'apply', job, role: 'STUDENT' } })
      return
    }
    if (student) setApplying(job)
    else openJob(job)
  }

  function postJob() {
    if (employer) {
      setEditing({ ...EMPTY_JOB })
      setError('')
      return
    }
    onRequestAuth({ mode: signedIn ? 'login' : 'register', role: 'EMPLOYER', reason: 'Đăng tin cần tài khoản nhà tuyển dụng.', intent: { type: 'post', role: 'EMPLOYER' } })
  }

  function startEdit(job) {
    const place = splitLocation(job.location)
    setEditing({ ...job, province: place.province, locationDetail: place.detail, employmentType: employmentTypeOf(job), salaryUnit: job.salaryUnit || 'HOUR', salaryMin: String(job.salaryMin), salaryMax: String(job.salaryMax), startTime: hhmm(job.startTime), endTime: hhmm(job.endTime),
      requirements: job.requirements || '', benefits: job.benefits || '', vacancies: job.vacancies ? String(job.vacancies) : '1',
      // Tin cũ đã quá hạn: để trống cho nhà tuyển dụng chọn hạn mới
      applicationDeadline: job.applicationDeadline && job.applicationDeadline >= isoToday() ? job.applicationDeadline : '' })
    setError('')
  }

  async function saveJob(payload) {
    setSaving(true)
    setError('')
    try {
      const update = Boolean(editing.id)
      await callApi(update ? `/api/jobs/${editing.id}` : '/api/jobs', { method: update ? 'PUT' : 'POST', token: session.accessToken, body: payload })
      setEditing(null)
      go('mine')
      clearFilters()
      setNotice(update ? 'Đã lưu thay đổi. Tin đang chờ Quản trị viên duyệt lại.' : 'Đã gửi tin. Tin sẽ hiển thị cho sinh viên sau khi Quản trị viên duyệt.')
      refresh()
    } catch (err) {
      setError(err instanceof TypeError ? 'Không kết nối được Spring Boot.' : err.message)
    } finally {
      setSaving(false)
    }
  }

  async function fillJob(job) {
    if (!window.confirm(`Đánh dấu “${job.title}” là đã đủ người? Sau bước này tin không nhận thêm đơn.`)) return
    setSaving(true)
    setError('')
    try {
      await callApi(`/api/jobs/${job.id}/fill`, { method: 'PATCH', token: session.accessToken })
      setNotice('Đã đánh dấu tin là Đã đủ người.')
      refresh()
    } catch (err) {
      setError(err instanceof TypeError ? 'Không kết nối được Spring Boot.' : err.message)
    } finally {
      setSaving(false)
    }
  }

  // FR-09: FILLED → COMPLETED (cần ít nhất 1 ứng viên đã được chấp nhận)
  async function completeJob(job) {
    if (!window.confirm(`Xác nhận công việc “${job.title}” đã hoàn thành? Sau bước này tin không chỉnh sửa được.`)) return
    setSaving(true)
    setError('')
    try {
      await callApi(`/api/jobs/${job.id}/complete`, { method: 'PATCH', token: session.accessToken })
      setNotice('Đã đánh dấu công việc Hoàn thành.')
      refresh()
    } catch (err) {
      if (err instanceof TypeError) setError('Không kết nối được Spring Boot.')
      else if (err.message === friendlyError(409)) setError('Chỉ hoàn thành được tin Đã đủ người và có ít nhất một ứng viên được chấp nhận.')
      else setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const applyLabel = employer ? 'Xem chi tiết' : 'Ứng tuyển'
  const navItems = signedIn
    ? [
        { key: 'home', label: 'Việc làm' },
        ...(admin ? [{ key: 'admin', label: 'Duyệt tin' }] : []),
        ...(employer ? [{ key: 'mine', label: 'Tin của tôi' }, { key: 'candidates', label: 'Ứng viên' }] : []),
        ...(student ? [{ key: 'applications', label: 'Đơn đã ứng tuyển' }] : []),
        ...(employer || student ? [{ key: 'profile', label: 'Hồ sơ' }] : []),
      ]
    : []

  // Bấm thông báo: đơn ứng tuyển → trang đơn; tin tuyển dụng (duyệt / từ chối) → Tin của tôi / Duyệt tin
  function openNotification(item) {
    if (admin) go('admin')
    else if (employer) go(item.applicationId ? 'candidates' : 'mine')
    else go('applications')
  }

  const jobList = (
    <>
      {error && <p className="form-error page-message" role="alert">{error}</p>}
      {notice && <p className="form-notice page-message" role="status">{notice}</p>}
      <div className="result-header">
        <strong>{loading ? 'Đang tải việc làm...' : visible.length > PAGE_SIZE ? `${visible.length} việc phù hợp · trang ${page}/${pageCount}` : `${visible.length} việc phù hợp`}</strong>
        <div className="result-tools">
          <label className="sort-field"><span>Sắp xếp</span>
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              {Object.entries(SORTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          {filtersActive && <button type="button" className="text-button" onClick={clearFilters}>Xóa bộ lọc</button>}
          <button type="button" className="text-button" onClick={refresh} disabled={loading}>Tải lại</button>
        </div>
      </div>
      {loading ? (
        <div className="jobs-empty"><h3>Đang tải việc làm...</h3><p>Đang lấy dữ liệu từ máy chủ.</p></div>
      ) : visible.length === 0 ? (
        <div className="jobs-empty">
          <div className="empty-icon"><Icon name="search" size={28} /></div>
          <h3>{filtersActive ? 'Chưa có việc khớp bộ lọc' : view === 'mine' ? 'Bạn chưa đăng tin nào' : 'Chưa có việc đang tuyển'}</h3>
          <p>{filtersActive ? (window_.from ? 'Thử nới rộng khung giờ hoặc bật “Gồm việc giờ linh hoạt”.' : 'Thử từ khóa hoặc bộ lọc khác.') : view === 'mine' ? 'Tạo tin đầu tiên để nhận ứng viên.' : 'Quay lại sau, nhà tuyển dụng đăng tin mới mỗi ngày.'}</p>
          {filtersActive && <button type="button" className="outline-button" onClick={clearFilters}>Xóa bộ lọc</button>}
          {!filtersActive && view === 'mine' && <button type="button" className="primary-button" onClick={postJob}>Đăng tin tuyển dụng</button>}
        </div>
      ) : (
        <>
          {sort === 'salary' && <p className="sort-hint">Thù lao được so trong cùng đơn vị: lương tháng trước, rồi theo buổi, rồi theo giờ.</p>}
          <div className="job-list">
            {pageJobs.map((job) => (
              <JobCard key={job.id} job={job} onOpen={openJob} onApply={apply} applyLabel={applyLabel}
                showActions={view === 'mine' && employer} onEdit={startEdit} onFill={fillJob} onComplete={completeJob} busy={saving} />
            ))}
          </div>
          {pageCount > 1 && (
            <nav className="pagination" aria-label="Phân trang việc làm">
              <button type="button" disabled={page === 1} onClick={() => goPage(page - 1)}>Trước</button>
              {Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => (
                <button key={number} type="button" className={number === page ? 'active' : ''} aria-current={number === page ? 'page' : undefined} onClick={() => goPage(number)}>{number}</button>
              ))}
              <button type="button" disabled={page === pageCount} onClick={() => goPage(page + 1)}>Sau</button>
            </nav>
          )}
        </>
      )}
    </>
  )

  const filterBar = (
    <div className="filter-bar" role="group" aria-label="Bộ lọc việc làm">
      <label className="filter-field keyword"><span>Từ khóa</span><span className="keyword-box"><Icon name="search" size={18} /><input type="search" placeholder="Tên việc, ngành nghề, nhà tuyển dụng..." value={query} onChange={(event) => setQuery(event.target.value)} /></span></label>
      <label className="filter-field"><span>Ngành nghề</span><select value={industry} onChange={(event) => setIndustry(event.target.value)}><option value="all">Tất cả</option>{industries.map(([name]) => <option key={name} value={name}>{name}</option>)}</select></label>
      <label className="filter-field"><span>Loại hình</span><select value={jobType} onChange={(event) => setJobType(event.target.value)}><option value="all">Tất cả</option><option value="PART_TIME">Bán thời gian ({typeCounts.PART_TIME})</option><option value="FULL_TIME">Toàn thời gian ({typeCounts.FULL_TIME})</option></select></label>
      <label className="filter-field"><span>Khu vực</span><select value={location} onChange={(event) => setLocation(event.target.value)}><option value="all">Tất cả</option><AreaOptions counts={areaCountMap} />{otherAreas.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
      <div className="filter-field salary-filter"><span id="filter-salary-label">Thù lao tối thiểu (VNĐ)</span>
        <span className="salary-pair">
          <input type="number" min="0" step="1000" inputMode="numeric" aria-labelledby="filter-salary-label" placeholder={SALARY_UNITS[salaryUnit].example[0]} value={minSalary} onChange={(event) => setMinSalary(event.target.value)} />
          <select aria-label="Đơn vị thù lao" value={salaryUnit} onChange={(event) => setSalaryUnit(event.target.value)}>
            {Object.entries(SALARY_UNITS).map(([key, unit]) => <option key={key} value={key}>{unit.suffix}</option>)}
          </select>
        </span>
      </div>
      <div className="filter-field wide">
        <span id="filter-time-label">Khung giờ rảnh</span>
        <TimeRangeField id="filter-time" value={window_} onChange={setWindow} compact />
      </div>
      <label className="check-inline"><input type="checkbox" checked={includeFlexible} onChange={(event) => setIncludeFlexible(event.target.checked)} disabled={!window_.from} />Gồm việc giờ linh hoạt</label>
    </div>
  )

  return (
    <div className="site">
      <header className="topbar">
        <div className="topbar-inner">
          <button type="button" className="brand" onClick={() => go('home')} aria-label="Về trang chủ">
            <span className="brand-mark">SF</span>
            <span className="brand-name">Student Freelance<small>Việc làm cho sinh viên</small></span>
          </button>
          <nav className="topnav" aria-label="Điều hướng chính">
            {signedIn
              ? navItems.map((item) => <button key={item.key} type="button" className={view === item.key ? 'active' : ''} aria-current={view === item.key ? 'page' : undefined} onClick={() => go(item.key)}>{item.label}</button>)
              : <>
                  <button type="button" onClick={() => scrollToId('jobs')}>Việc làm</button>
                  <button type="button" onClick={() => scrollToId('shifts')}>Theo khung giờ</button>
                  <button type="button" onClick={() => scrollToId('industries')}>Ngành nghề</button>
                  <button type="button" onClick={() => scrollToId('employers')}>Nhà tuyển dụng</button>
                </>}
          </nav>
          <div className="topbar-actions">
            {signedIn ? (
              <>
                {employer && <button type="button" className="cta-button small" onClick={postJob}><Icon name="plus" size={16} />Đăng tin</button>}
                <NotificationBell token={session.accessToken} onOpenItem={openNotification} />
                <button type="button" className="account-chip" onClick={() => (employer || student) && go('profile')} title={session.email}>
                  <span className="avatar">{session.fullName?.slice(0, 1).toUpperCase() || '?'}</span>
                  <span className="account-text">{session.fullName}<small>{employer ? 'Nhà tuyển dụng' : student ? 'Sinh viên' : 'Quản trị viên'}</small></span>
                </button>
                <button type="button" className="ghost-button" onClick={onLogout}>Đăng xuất</button>
              </>
            ) : (
              <>
                <button type="button" className="ghost-button" onClick={() => onRequestAuth({ mode: 'login' })}>Đăng nhập</button>
                <button type="button" className="cta-button small" onClick={() => onRequestAuth({ mode: 'register' })}>Đăng ký</button>
              </>
            )}
          </div>
        </div>
      </header>

      {jobId ? (
        <JobDetailPage job={detailJob} loading={detailLoading} error={fetched.id === jobId ? fetched.error : ''}
          canApply={!employer && !admin} onApply={apply} onBack={leaveJob} onOpenJob={openJob}
          sameEmployerJobs={detailJob ? allJobs.filter((job) => job.employerId === detailJob.employerId && job.id !== detailJob.id).slice(0, 3) : []} />
      ) : view === 'home' ? (
        <main>
          <section className="hero">
            <div className="hero-inner">
              <div className="hero-top">
              <div className="hero-copy">
              <h1>{employer ? 'Tuyển sinh viên làm theo ca hoặc toàn thời gian.' : 'Việc làm hợp với lịch học của bạn.'}</h1>
              <p className="hero-lead">{employer ? 'Đăng tin kèm khung giờ làm việc để sinh viên phù hợp tìm thấy bạn.' : 'Việc bán thời gian theo ca và việc toàn thời gian cho sinh viên sắp tốt nghiệp. Chọn ngành nghề, khu vực và khung giờ bạn rảnh ở bộ lọc bên dưới.'}</p>
              <button type="button" className="cta-button hero-cta" onClick={() => scrollToId('jobs')}><Icon name="search" size={18} />{employer ? 'Xem việc đang tuyển' : 'Tìm việc phù hợp'}</button>
              <dl className="hero-stats">
                <div><dt>Việc đang tuyển</dt><dd>{allJobs.length}</dd></div>
                <div><dt>Nhà tuyển dụng</dt><dd>{employerCount}</dd></div>
                <div><dt>Khu vực</dt><dd>{areaCounts.length}</dd></div>
              </dl>
              </div>

              <aside className="day-board" aria-label="Các ca làm trong ngày">
                <h2>Ca làm trong ngày</h2>
                <ol>
                  {dayBoard.map((job) => (
                    <li key={job.id}>
                      <button type="button" onClick={() => openJob(job)}>
                        <span className={`board-time period-bg-${periodOf(job)}`}>{hhmm(job.startTime)}<small>{hhmm(job.endTime)}</small></span>
                        <span className="board-text"><strong>{job.title}</strong><span className="board-sub"><TypeBadge job={job} size="sm" /><small>{areaOf(job.location)}</small></span><em>{salaryLabel(job)}</em></span>
                      </button>
                    </li>
                  ))}
                  {dayBoard.length === 0 && <li className="board-empty">Chưa có ca làm có giờ cố định.</li>}
                </ol>
                <button type="button" className="board-more" onClick={() => scrollToId('shifts')}>Xem theo ca sáng, chiều, tối</button>
              </aside>
              </div>

            </div>
          </section>

          <section className="band" id="shifts" aria-labelledby="shifts-title">
            <div className="container">
              <h2 id="shifts-title" className="section-title">Tìm theo ca làm</h2>
              <div className="shift-grid">
                {shiftCounts.map((shift) => (
                  <button key={shift.key} type="button" className={`shift-tile period-${shift.key} ${window_.from === shift.from && window_.to === shift.to ? 'selected' : ''}`} onClick={() => pickShift(shift.from, shift.to)}>
                    <Icon name={shift.key === 'morning' ? 'sun' : shift.key === 'afternoon' ? 'sunset' : 'moon'} size={26} />
                    <strong>{shift.label}</strong>
                    <span>{shift.from} – {shift.to}</span>
                    <em>{shift.count} việc</em>
                  </button>
                ))}
                <button type="button" className="shift-tile period-flex" onClick={() => pickShift('', '', true)}>
                  <Icon name="shuffle" size={26} />
                  <strong>Giờ linh hoạt</strong>
                  <span>Tự sắp xếp thời gian</span>
                  <em>{flexibleCount} việc</em>
                </button>
              </div>
            </div>
          </section>

          <section className="band tint" id="industries" aria-labelledby="industries-title">
            <div className="container">
              <h2 id="industries-title" className="section-title">Ngành nghề đang tuyển</h2>
              <div className="industry-grid">
                {industries.map(([name, count]) => (
                  <button key={name} type="button" className={`industry-tile ${industry === name ? 'selected' : ''}`} onClick={() => pickIndustry(industry === name ? 'all' : name)} aria-pressed={industry === name}>
                    <IndustryBadge industry={name} size="lg" />
                    <strong>{name}</strong>
                    <span>{count} việc</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="steps-band" aria-labelledby="steps-title">
            <div className="container">
              <h2 id="steps-title" className="section-title">Bắt đầu trong 3 bước</h2>
              <ol className="steps">
                <li className="step-morning"><span className="step-num">1</span><Icon name="clock" size={28} /><strong>Chọn giờ rảnh</strong><p>Đặt khung giờ bạn đi làm được, ví dụ 17:00 – 19:00 sau giờ học.</p></li>
                <li className="step-afternoon"><span className="step-num">2</span><Icon name="briefcase" size={28} /><strong>Ứng tuyển bằng hồ sơ</strong><p>CV (PDF) trong hồ sơ được đính kèm sẵn, chỉ cần viết vài dòng giới thiệu.</p></li>
                <li className="step-evening"><span className="step-num">3</span><Icon name="check" size={28} /><strong>Nhận kết quả</strong><p>Theo dõi đơn ở mục Đơn đã ứng tuyển: Chờ xét duyệt, Đã chấp nhận hoặc Đã từ chối.</p></li>
              </ol>
            </div>
          </section>

          <section className="band" id="jobs" aria-labelledby="jobs-title">
            <div className="container">
              <div className="section-head">
                <h2 id="jobs-title" className="section-title">Việc làm mới nhất</h2>
                <p>{allJobs.length} việc đang tuyển từ {employerCount} nhà tuyển dụng</p>
              </div>
              {filterBar}
              <div className="jobs-layout">
                <div className="jobs-main">{jobList}</div>
                <aside className="jobs-aside">
                  <section className="aside-card">
                    <h3>Lương theo giờ cao nhất</h3>
                    <ul className="top-paid">
                      {topPaid.map((job) => (
                        <li key={job.id}><button type="button" onClick={() => openJob(job)}><IndustryBadge industry={job.industry} size="sm" /><span><strong>{job.title}</strong><small>{salaryLabel(job)}</small></span></button></li>
                      ))}
                    </ul>
                  </section>
                  <section className="aside-card">
                    <h3>Việc theo khu vực</h3>
                    <ul className="area-bars">
                      {areaCounts.map(([name, count]) => (
                        <li key={name}><button type="button" onClick={() => setLocation(location === name ? 'all' : name)} aria-pressed={location === name} className={location === name ? 'active' : ''}>
                          <span className="area-row"><span>{name}</span><strong>{count}</strong></span>
                          <span className="area-track"><span style={{ width: `${(count / Math.max(1, allJobs.length)) * 100}%` }} /></span>
                        </button></li>
                      ))}
                    </ul>
                  </section>
                  <section className="aside-card tips">
                    <h3>Mẹo ứng tuyển</h3>
                    <ul>
                      <li>Cập nhật trường, chuyên ngành và tải CV (PDF) lên Hồ sơ trước khi ứng tuyển.</li>
                      <li>Ghi rõ ngày bạn đi làm được trong lời giới thiệu.</li>
                      <li>Mỗi tin chỉ ứng tuyển được một lần, hãy đọc kỹ mô tả.</li>
                    </ul>
                  </section>
                  {!employer && (
                    <section className="aside-card promo">
                      <h3>Bạn đang tuyển người?</h3>
                      <p>Đăng tin bán thời gian hoặc toàn thời gian để sinh viên phù hợp tìm thấy bạn.</p>
                      <button type="button" className="cta-button small" onClick={postJob}>Đăng tin</button>
                    </section>
                  )}
                </aside>
              </div>
            </div>
          </section>

          {!employer && (
            <section className="employer-band" id="employers">
              <div className="container employer-inner">
                <div>
                  <h2>Bạn đang tuyển sinh viên?</h2>
                  <p>Đăng tin miễn phí cho việc bán thời gian hoặc toàn thời gian và nhận đơn từ sinh viên phù hợp.</p>
                </div>
                <button type="button" className="light-button" onClick={postJob}>Đăng tin tuyển dụng</button>
              </div>
            </section>
          )}
        </main>
      ) : (
        <main className="container page">
          {view === 'admin' && admin ? (
            <AdminPanel session={session} />
          ) : view === 'profile' ? (
            <ProfilePage session={session} onProfileSaved={onProfileSaved} />
          ) : view === 'applications' || view === 'candidates' ? (
            <ApplicationCenter session={session} employer={employer} jobs={mine} notice={notice} />
          ) : (
            <>
              <div className="section-title-row">
                <div>
                  <h2>Tin tuyển dụng của tôi</h2>
                  <p>Chỉnh sửa tin đang tuyển, đánh dấu đủ người và xác nhận hoàn thành.</p>
                </div>
                <button type="button" className="primary-button" onClick={postJob}><Icon name="plus" size={16} />Đăng tin mới</button>
              </div>
              {jobList}
            </>
          )}
        </main>
      )}

      <footer className="footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <span className="brand-mark">SF</span>
            <p>Student Freelance Marketplace kết nối sinh viên với việc làm bán thời gian theo ca và việc làm toàn thời gian.</p>
          </div>
          <div>
            <h3>Sinh viên</h3>
            <button type="button" onClick={() => { go('home'); setTimeout(() => scrollToId('jobs'), 0) }}>Tìm việc làm</button>
            <button type="button" onClick={() => pickShift('17:00', '23:00')}>Việc ca tối</button>
            <button type="button" onClick={() => pickShift('06:00', '12:00')}>Việc ca sáng</button>
          </div>
          <div>
            <h3>Nhà tuyển dụng</h3>
            <button type="button" onClick={postJob}>Đăng tin tuyển dụng</button>
            {employer && <button type="button" onClick={() => go('candidates')}>Xem ứng viên</button>}
          </div>
          <div>
            <h3>Khu vực</h3>
            {areaCounts.slice(0, 4).map(([item]) => <button key={item} type="button" onClick={() => { go('home'); setLocation(item); setTimeout(() => scrollToId('jobs'), 0) }}>{item}</button>)}
          </div>
        </div>
        <p className="footer-note">Đồ án Chuyên đề tốt nghiệp 2, Trường Đại học Văn Lang. Xây dựng bằng ReactJS, Spring Boot và MySQL.</p>
      </footer>

      {applying && <ApplyJobModal job={applying} token={session.accessToken} onCancel={() => setApplying(null)} onSuccess={() => { setApplying(null); go('applications'); setNotice('Đã gửi đơn ứng tuyển. Theo dõi kết quả tại đây.') }} />}
      {editing && <JobForm key={editing.id || 'new'} initial={editing} saving={saving} serverError={error} onCancel={() => setEditing(null)} onSave={saveJob} />}
    </div>
  )
}

