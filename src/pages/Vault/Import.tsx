import { useEffect, useMemo, useState } from 'react'
import type { ChangeEvent } from 'react'
import {
  Card, Steps, Button, Table, Space, Tag, App, Tooltip, AutoComplete, Input, Alert, Result,
  Statistic, Checkbox,
} from 'antd'
import {
  ArrowLeftOutlined, ReloadOutlined,
  CopyOutlined, CheckCircleOutlined,
  FileTextOutlined, ThunderboltOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { vaultApi } from '@/api/vault'
import type {
  ImportCandidate, ImportCommitResponse, ImportUploadResponse, VaultApp,
} from '@/api/types'
import { copyWithAutoClear } from '@/utils/clipboard'
import { safeHttpUrl } from '@/utils/url'

const { Step } = Steps
const { TextArea } = Input

// 文本输入上限：与后端 @Size 一致 64KB
const MAX_TEXT_LENGTH = 65536

// ============== Step 1: 粘贴文本 ==============
function PasteStep(props: {
  text: string
  setText: (t: string) => void
  source: string
  setSource: (s: string) => void
  useLlm: boolean
  setUseLlm: (v: boolean) => void
  onParse: () => void
  parsing: boolean
  errorMsg: string
}) {
  const {
    text, setText, source, setSource, useLlm, setUseLlm, onParse, parsing, errorMsg,
  } = props
  const tooLong = text.length > MAX_TEXT_LENGTH
  const empty = text.trim().length === 0

  return (
    <div style={{ padding: '24px 0' }}>
      <Alert
        type="info"
        showIcon
        message="把手机备忘录、应用设置邮件等内容一次性粘贴进来，默认使用本地正则解析，完全离线；勾选 AI 解析后会把文本发送给 MiniMax 由模型识别账号密码"
        style={{ marginBottom: 16 }}
      />

      <div style={{ marginBottom: 8, fontSize: 13, color: 'rgba(0,0,0,0.65)' }}>
        <FileTextOutlined /> 来源标识（可选，便于以后追溯）
      </div>
      <Input
        value={source}
        onChange={(e: ChangeEvent<HTMLInputElement>) => setSource(e.target.value)}
        placeholder="例：小米备忘录 2024-01-15"
        style={{ marginBottom: 16 }}
        maxLength={100}
      />

      <div style={{ marginBottom: 8, fontSize: 13, color: 'rgba(0,0,0,0.65)' }}>
        <ThunderboltOutlined /> 粘贴文本内容
      </div>
      <TextArea
        value={text}
        onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setText(e.target.value)}
        placeholder={'支持任意格式，例如：\n\n小米账号\n用户名：13800138000\n密码：MyP@ssw0rd\n\nGitHub\n用户名：xiangwen\n密码：gh_token_abc123\n\n淘宝\n账号：my_taobao\n密码：tb_secret_2024\n'}
        autoSize={{ minRows: 10, maxRows: 18 }}
        status={tooLong ? 'error' : undefined}
        style={{ fontFamily: 'Consolas, Monaco, monospace', fontSize: 13 }}
      />
      <div style={{
        marginTop: 4, display: 'flex', justifyContent: 'space-between',
        color: tooLong ? '#ff4d4f' : 'rgba(0,0,0,0.45)', fontSize: 12,
      }}>
        <span>每组用空行分隔效果最佳，默认本地正则解析，勾选 AI 解析可提高识别率</span>
        <span>{text.length} / {MAX_TEXT_LENGTH} 字符</span>
      </div>

      <Checkbox
        checked={useLlm}
        onChange={(e) => setUseLlm(e.target.checked)}
        style={{ marginTop: 16 }}
      >
        启用 AI 解析（会把粘贴文本发送到 MiniMax 服务器；不勾选则使用本地正则，完全离线）
      </Checkbox>

      <div style={{ marginTop: 24, textAlign: 'center' }}>
        <Button
          type="primary"
          size="large"
          loading={parsing}
          disabled={empty || tooLong}
          onClick={onParse}
        >
          {parsing ? '解析中...' : '开始解析'}
        </Button>
      </div>

      {/* 模型报错等失败原因：后端会把模型原始报错信息带回来，这里完整展示 */}
      {errorMsg && (
        <Alert
          type="error"
          showIcon
          message="识别失败"
          description={errorMsg}
          style={{ marginTop: 16 }}
        />
      )}
    </div>
  )
}

// ============== Step 2: 核对 ==============
function ReviewStep(props: {
  candidates: ImportCandidate[]
  setCandidates: (c: ImportCandidate[]) => void
  selected: Set<string>
  setSelected: (s: Set<string>) => void
  stats: ImportUploadResponse['stats'] | null
  parseMethod: string
  apps: VaultApp[]
  onCommit: () => void
  onReUpload: () => void
  committing: boolean
}) {
  const {
    candidates, setCandidates, selected, setSelected, stats, parseMethod,
    apps, onCommit, onReUpload, committing,
  } = props
  const { message } = App.useApp()
  const [visiblePwd, setVisiblePwd] = useState<Set<string>>(new Set())

  const updateField = (tempId: string, field: keyof ImportCandidate, value: string) => {
    setCandidates(candidates.map((c) => (c.tempId === tempId ? { ...c, [field]: value } : c)))
  }

  const copy = async (text: string, label: string) => {
    if (!text) return
    const ok = await copyWithAutoClear(text)
    if (ok) message.success(`${label}已复制`)
  }

  const appOptions = useMemo(
    () => apps.map((a) => ({ value: a.name, label: a.name })),
    [apps],
  )

  const allSelected = candidates.length > 0 && selected.size === candidates.length

  const columns: any[] = [
    {
      title: (
        <input
          type="checkbox"
          checked={allSelected}
          onChange={(e: any) => setSelected(e.target.checked ? new Set(candidates.map((c) => c.tempId)) : new Set())}
          style={{ cursor: 'pointer' }}
        />
      ),
      width: 50,
      render: (_: unknown, r: ImportCandidate) => (
        <input
          type="checkbox"
          checked={selected.has(r.tempId)}
          onChange={(e: any) => {
            const next = new Set(selected)
            if (e.target.checked) next.add(r.tempId)
            else next.delete(r.tempId)
            setSelected(next)
          }}
          style={{ cursor: 'pointer' }}
        />
      ),
    },
    {
      title: '应用',
      width: 200,
      render: (_: unknown, r: ImportCandidate) => {
        const inList = appOptions.some((o) => o.value === r.appName)
        const opts = inList
          ? appOptions
          : [{ value: r.appName, label: `${r.appName}（新建）` }, ...appOptions]
        return (
          <AutoComplete
            value={r.appName}
            options={opts}
            filterOption={(input: string, option: any) =>
              (option?.value ?? '').toLowerCase().includes(input.toLowerCase())
            }
            onChange={(v: string) => updateField(r.tempId, 'appName', v)}
            style={{ width: '100%' }}
            placeholder="应用名"
          />
        )
      },
    },
    {
      title: '用户名',
      width: 180,
      render: (_: unknown, r: ImportCandidate) => (
        <Space size={4} style={{ width: '100%' }}>
          <Input
            value={r.username}
            onChange={(e: any) => updateField(r.tempId, 'username', e.target.value)}
            style={{ flex: 1 }}
          />
          {r.username && (
            <Tooltip title="复制">
              <Button
                type="text" size="small" icon={<CopyOutlined />}
                onClick={() => copy(r.username, '用户名')}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
    {
      title: '密码',
      width: 220,
      render: (_: unknown, r: ImportCandidate) => (
        <Space.Compact style={{ width: '100%' }}>
          <Input.Password
            value={r.password}
            visibilityToggle={{
              visible: visiblePwd.has(r.tempId),
              onVisibleChange: (v: boolean) => {
                const next = new Set(visiblePwd)
                if (v) next.add(r.tempId)
                else next.delete(r.tempId)
                setVisiblePwd(next)
              },
            }}
            onChange={(e: any) => updateField(r.tempId, 'password', e.target.value)}
            placeholder="密码"
          />
          {r.password && (
            <Button
              type="text" size="small" icon={<CopyOutlined />}
              onClick={() => copy(r.password, '密码')}
            />
          )}
        </Space.Compact>
      ),
    },
    {
      title: '网址',
      width: 200,
      render: (_: unknown, r: ImportCandidate) => {
        const invalidUrl = !!r.url && !safeHttpUrl(r.url)
        return (
          <Tooltip title={invalidUrl ? '仅 http:// 或 https:// 链接会在列表中作为可点击链接，其它将按纯文本保存' : undefined}>
            <Input
              value={r.url ?? ''}
              onChange={(e: any) => updateField(r.tempId, 'url', e.target.value)}
              placeholder="https://..."
              status={invalidUrl ? 'warning' : undefined}
            />
          </Tooltip>
        )
      },
    },
    {
      title: '备注',
      render: (_: unknown, r: ImportCandidate) => (
        <Input
          value={r.notes ?? ''}
          onChange={(e: any) => updateField(r.tempId, 'notes', e.target.value)}
          placeholder="可选"
        />
      ),
    },
    {
      title: '置信度',
      dataIndex: 'confidence',
      width: 90,
      render: (v: number) => {
        const color = v >= 0.7 ? 'green' : v >= 0.4 ? 'orange' : 'red'
        return <Tag color={color}>{Math.round(v * 100)}%</Tag>
      },
    },
    {
      title: '来源',
      dataIndex: 'source',
      width: 140,
      render: (v: string) => (
        <Tooltip title={v}>
          <span className="muted" style={{ fontSize: 12 }}>{v}</span>
        </Tooltip>
      ),
    },
  ]

  return (
    <div style={{ padding: '16px 0' }}>
      {stats && (
        <Space wrap style={{ marginBottom: 16 }}>
          <Statistic
            title="识别候选" value={stats.totalCandidates}
            valueStyle={{ fontSize: 16, color: '#1677ff' }} style={{ marginRight: 16 }}
          />
          <Statistic
            title="高置信度" value={stats.highConfidence}
            valueStyle={{ fontSize: 16, color: '#52c41a' }} style={{ marginRight: 16 }}
          />
          {stats.lowConfidence > 0 && (
            <Statistic
              title="需检查" value={stats.lowConfidence}
              valueStyle={{ fontSize: 16, color: '#faad14' }} style={{ marginRight: 16 }}
            />
          )}
          <Tag>解析方式: {parseMethod === 'llm' ? 'AI 解析（LLM）' : '本地正则'}</Tag>
        </Space>
      )}

      {stats && stats.lowConfidence > 0 && (
        <Alert
          type="warning"
          showIcon
          message={`有 ${stats.lowConfidence} 条置信度较低，请仔细核对后再导入`}
          style={{ marginBottom: 16 }}
        />
      )}

      <Table
        rowKey="tempId"
        columns={columns}
        dataSource={candidates}
        pagination={false}
        size="small"
        scroll={{ x: 'max-content' }}
      />

      <Space style={{ marginTop: 16, justifyContent: 'flex-end', display: 'flex' }}>
        <Button icon={<ReloadOutlined />} onClick={onReUpload} disabled={committing}>
          重新粘贴
        </Button>
        <Button
          type="primary"
          loading={committing}
          disabled={selected.size === 0}
          onClick={onCommit}
        >
          导入选中的 {selected.size} 项
        </Button>
      </Space>
    </div>
  )
}

// ============== Step 3: 完成 ==============
function DoneStep(props: {
  result: ImportCommitResponse
  onAgain: () => void
  onBack: () => void
}) {
  const { result, onAgain, onBack } = props
  return (
    <Result
      status="success"
      icon={<CheckCircleOutlined />}
      title="导入完成"
      subTitle={
        <div>
          <div>成功导入 <b style={{ color: '#52c41a' }}>{result.importedCount}</b> 条</div>
          {result.newApps.length > 0 && (
            <div style={{ marginTop: 4 }}>
              新建应用：
              {result.newApps.map((n) => (
                <Tag key={n} color="blue" style={{ marginLeft: 4 }}>{n}</Tag>
              ))}
            </div>
          )}
          {result.skippedCount > 0 && (
            <div style={{ marginTop: 4, color: 'rgba(0,0,0,0.45)' }}>
              跳过 {result.skippedCount} 条
            </div>
          )}
        </div>
      }
      extra={[
        <Button key="back" onClick={onBack}>回到保管箱</Button>,
        <Button key="again" type="primary" onClick={onAgain}>再导一批</Button>,
      ]}
    />
  )
}

// ============== 主页面 ==============
export default function Import() {
  const navigate = useNavigate()
  const { message } = App.useApp()

  const [step, setStep] = useState(0)

  // 文本输入
  const [pasteText, setPasteText] = useState('')
  const [pasteSource, setPasteSource] = useState('')
  // 是否启用 AI（LLM）解析：默认 false = 本地正则，完全离线
  const [useLlm, setUseLlm] = useState(false)
  const [parsing, setParsing] = useState(false)
  const [parseError, setParseError] = useState('')

  // 候选 + 提交
  const [candidates, setCandidates] = useState<ImportCandidate[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [apps, setApps] = useState<VaultApp[]>([])
  const [stats, setStats] = useState<ImportUploadResponse['stats'] | null>(null)
  const [parseMethod, setParseMethod] = useState('')
  const [committing, setCommitting] = useState(false)
  const [result, setResult] = useState<ImportCommitResponse | null>(null)

  // 进入 step 2 时加载已有 apps
  useEffect(() => {
    if (step === 1) {
      vaultApi.listApps().then(setApps).catch(() => setApps([]))
    }
  }, [step])

  // 提交文本解析
  const onParseText = async () => {
    if (!pasteText.trim()) {
      message.warning('请先粘贴内容')
      return
    }
    setParsing(true)
    setParseError('')
    try {
      const res = await vaultApi.parseTextImport(
        pasteText,
        pasteSource.trim() || undefined,
        useLlm,
      )
      if (res.candidates.length === 0) {
        message.warning('未识别到任何账号密码，请检查内容格式后重试')
        return
      }
      setCandidates(res.candidates)
      setStats(res.stats)
      setParseMethod(res.parseMethod)
      setSelected(new Set(res.candidates.map((c) => c.tempId)))
      setStep(1)
    } catch (e) {
      // 后端在模型报错时会把模型原始错误信息带回来（业务码 1201），这里完整展示
      const msg = e instanceof Error ? e.message : ''
      setParseError(msg || '识别失败，请稍后重试')
    } finally {
      setParsing(false)
    }
  }

  const onCommit = async () => {
    if (selected.size === 0) {
      message.warning('请至少选择一项')
      return
    }
    const picked = candidates.filter((c) => selected.has(c.tempId))
    const invalid = picked.filter(
      (c) => !c.appName?.trim() || !c.username?.trim() || !c.password?.trim(),
    )
    if (invalid.length > 0) {
      message.warning(
        `有 ${invalid.length} 条缺少应用名 / 用户名 / 密码，请补全或取消勾选后再导入`,
      )
      return
    }
    setCommitting(true)
    try {
      const items = picked.map((c) => ({
        tempId: c.tempId,
        appName: c.appName.trim(),
        username: c.username.trim(),
        password: c.password,
        url: c.url,
        notes: c.notes,
      }))
      const res = await vaultApi.commitImport(items)
      setResult(res)
      setStep(2)
    } catch (e) {
      // 错误已处理
    } finally {
      setCommitting(false)
    }
  }

  const onReUpload = () => {
    setCandidates([])
    setSelected(new Set())
    setStats(null)
    setResult(null)
    setParseMethod('')
    setPasteText('')
    setPasteSource('')
    setStep(0)
  }

  return (
    <Card
      title="导入密码"
      extra={
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/vault')}>
          回到保管箱
        </Button>
      }
    >
      <Steps current={step} style={{ marginBottom: 24 }}>
        <Step title="粘贴文本" />
        <Step title="核对结果" />
        <Step title="完成" />
      </Steps>

      {step === 0 && (
        <PasteStep
          text={pasteText}
          setText={setPasteText}
          source={pasteSource}
          setSource={setPasteSource}
          useLlm={useLlm}
          setUseLlm={setUseLlm}
          onParse={onParseText}
          parsing={parsing}
          errorMsg={parseError}
        />
      )}

      {step === 1 && (
        <ReviewStep
          candidates={candidates}
          setCandidates={setCandidates}
          selected={selected}
          setSelected={setSelected}
          stats={stats}
          parseMethod={parseMethod}
          apps={apps}
          onCommit={onCommit}
          onReUpload={onReUpload}
          committing={committing}
        />
      )}

      {step === 2 && result && (
        <DoneStep
          result={result}
          onAgain={onReUpload}
          onBack={() => navigate('/vault')}
        />
      )}
    </Card>
  )
}
