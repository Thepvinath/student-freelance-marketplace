import { useState } from 'react'
import Icon from './Icon.jsx'
import { TypeBadge } from './JobBadges.jsx'
import { RatingBadge } from './Reviews.jsx'
import { DayBar } from './TimeRange.jsx'
import {
  EMPLOYMENT_TYPES, acceptsApplications, companyInitials, companyTone, deadlineOf, employerNameOf, employmentTypeOf,
  formatDay, linesOf, periodOf, postedAgo, salaryLabel, workTimeLabel,
} from './jobUtils.js'

// Sprint 6: logo chữ của công ty (chưa có ảnh logo thật)
export function CompanyLogo({ name, size = 'md' }) {
  return (
    <span className={`company-logo tone-${companyTone(name)} ${size}`} aria-hidden="true">
      {companyInitials(name)}
    </span>
  )
}

export function DeadlinePill({ job }) {
  const deadline = deadlineOf(job)
  if (!deadline) return null
  return (
    <span className={`deadline-pill ${deadline.expired ? 'expired' : deadline.soon ? 'soon' : ''}`}>
      <Icon name="calendar" size={14} />
      {deadline.expired ? deadline.label : `Hạn nộp ${deadline.date}`}
    </span>
  )
}

// Mỗi dòng là một ý; một dòng thì hiện thành đoạn văn
function TextBlock({ text }) {
  const lines = linesOf(text)
  if (lines.length <= 1) return <p className="job-page-text">{lines[0]}</p>
  return <ul className="job-page-list">{lines.map((line, index) => <li key={index}>{line}</li>)}</ul>
}

const JOB_STATUS = {
  OPEN: 'Đang tuyển',
  FILLED: 'Đã đủ người',
  COMPLETED: 'Hoàn thành',
}

export default function JobDetailPage({ job, loading, error, canApply, onApply, onBack, onOpenJob, sameEmployerJobs }) {
  const [copied, setCopied] = useState('')

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied('Đã sao chép liên kết tin tuyển dụng.')
    } catch {
      setCopied(`Sao chép thủ công: ${window.location.href}`)
    }
  }

  if (loading || error || !job) {
    return (
      <main className="container page job-page">
        <button type="button" className="back-link" onClick={onBack}><Icon name="back" size={18} />Quay lại danh sách việc làm</button>
        <div className="jobs-empty">
          <div className="empty-icon"><Icon name="search" size={28} /></div>
          <h3>{loading ? 'Đang tải tin tuyển dụng...' : 'Tin tuyển dụng không còn hiển thị'}</h3>
          <p>{loading ? 'Đang lấy dữ liệu từ máy chủ.' : error || 'Tin đã đủ người, đã hết hạn hoặc chưa được duyệt.'}</p>
          {!loading && <button type="button" className="primary-button" onClick={onBack}>Xem việc làm khác</button>}
        </div>
      </main>
    )
  }

  const company = employerNameOf(job)
  const deadline = deadlineOf(job)
  const open = acceptsApplications(job)
  const applyText = job.jobStatus !== 'OPEN' ? JOB_STATUS[job.jobStatus] || 'Ngừng tuyển' : deadline?.expired ? 'Đã hết hạn nộp' : 'Ứng tuyển ngay'

  return (
    <main className="container page job-page">
      <button type="button" className="back-link" onClick={onBack}><Icon name="back" size={18} />Quay lại danh sách việc làm</button>

      <div className="job-page-grid">
        <article className="job-page-main">
          <header className="job-page-card job-page-head">
            <div className="job-page-title">
              <CompanyLogo name={company} size="lg" />
              <div>
                <h1>{job.title}</h1>
                <p className="job-page-company">{company}</p>
                <span className="detail-pills">
                  <TypeBadge job={job} />
                  {job.jobStatus !== 'OPEN' && <span className="status-pill status-filled">{JOB_STATUS[job.jobStatus] || job.jobStatus}</span>}
                  <DeadlinePill job={job} />
                </span>
              </div>
            </div>

            <dl className="job-page-facts">
              <div><dt><Icon name="money" size={18} />Thù lao</dt><dd className="money">{salaryLabel(job)}</dd></div>
              <div><dt><Icon name="pin" size={18} />Địa điểm</dt><dd>{job.location}</dd></div>
              <div><dt><Icon name="clock" size={18} />Khung giờ</dt><dd>{workTimeLabel(job)}</dd></div>
            </dl>

            <div className="job-page-actions">
              {canApply && <button type="button" className="cta-button" disabled={!open} onClick={() => onApply(job)}>{applyText}</button>}
              <button type="button" className="outline-button" onClick={copyLink}><Icon name="link" size={17} />Sao chép liên kết</button>
              {deadline && !deadline.expired && <span className={`deadline-left ${deadline.soon ? 'soon' : ''}`}>{deadline.label} để nộp hồ sơ</span>}
            </div>
            {copied && <p className="form-notice copy-notice" role="status">{copied}</p>}
          </header>

          <section className="job-page-card" aria-labelledby="job-desc-title">
            <h2 id="job-desc-title">Mô tả công việc</h2>
            <TextBlock text={job.description} />
          </section>

          {job.requirements && (
            <section className="job-page-card" aria-labelledby="job-req-title">
              <h2 id="job-req-title">Yêu cầu ứng viên</h2>
              <TextBlock text={job.requirements} />
            </section>
          )}

          {job.benefits && (
            <section className="job-page-card" aria-labelledby="job-benefit-title">
              <h2 id="job-benefit-title">Quyền lợi</h2>
              <TextBlock text={job.benefits} />
            </section>
          )}

          <section className="job-page-card" aria-labelledby="job-time-title">
            <h2 id="job-time-title">Thời gian làm việc</h2>
            <p className={`job-time period-text-${periodOf(job)}`}><Icon name="clock" size={16} /><strong>{workTimeLabel(job)}</strong></p>
            <DayBar from={job.startTime} to={job.endTime} period={periodOf(job)} />
            <p className="job-page-text">{job.workSchedule}</p>
          </section>
        </article>

        <aside className="job-page-aside">
          <section className="aside-card">
            <h3>Thông tin chung</h3>
            <dl className="job-page-general">
              <div><dt>Ngành nghề</dt><dd>{job.industry}</dd></div>
              <div><dt>Loại hình</dt><dd>{EMPLOYMENT_TYPES[employmentTypeOf(job)].label}</dd></div>
              <div><dt>Số lượng cần tuyển</dt><dd>{job.vacancies ? `${job.vacancies} người` : 'Không ghi'}</dd></div>
              <div><dt>Hạn nộp hồ sơ</dt><dd>{deadline ? deadline.date : 'Không ghi hạn'}</dd></div>
              <div><dt>Ngày đăng</dt><dd>{formatDay(job.createdAt)} ({postedAgo(job.createdAt).toLocaleLowerCase('vi-VN')})</dd></div>
            </dl>
          </section>

          <section className="aside-card company-card">
            <div className="company-card-head">
              <CompanyLogo name={company} />
              <div><small>Nhà tuyển dụng</small><strong>{company}</strong></div>
            </div>
            <RatingBadge userId={job.employerId} empty="Nhà tuyển dụng chưa có đánh giá" />
          </section>

          {sameEmployerJobs.length > 0 && (
            <section className="aside-card">
              <h3>Việc khác của {company}</h3>
              <ul className="top-paid">
                {sameEmployerJobs.map((item) => (
                  <li key={item.id}>
                    <a href={`/viec-lam/${item.id}`} onClick={(event) => { event.preventDefault(); onOpenJob(item) }}>
                      <span><strong>{item.title}</strong><small>{salaryLabel(item)}</small></span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </main>
  )
}
