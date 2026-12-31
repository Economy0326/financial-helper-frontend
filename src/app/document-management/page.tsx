"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery, useMutation } from "@tanstack/react-query";
import { safeOfficialLink } from "@/lib/financial-information/information-links.mjs";
import { ListPagination } from "@/components/ui/ListPagination";
import { Toast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { AppHeader } from "@/components/layout/AppHeader";
import { useSessionQuery } from "@/lib/query/session";
import { apiFetch } from "@/lib/api/client";
import { ApiResponseError } from "@/lib/api/errors";

const endpoint = "/source-review/managed-documents";
function isPolicyNews(url: string) {
  try { const page=new URL(url); return page.origin==="https://www.korea.kr" && page.pathname==="/news/policyNewsView.do" && /^\?newsId=\d{9}$/.test(page.search) && !page.hash && !page.username && !page.password; }
  catch { return false; }
}
function registrationUrl(raw: string) {
  try {
    const url = new URL(raw.trim());
    for (const key of ["utm_source","utm_medium","utm_campaign","utm_content","utm_term","gclid","fbclid"])
      url.searchParams.delete(key);
    return url.href;
  } catch { return raw.trim(); }
}
function isPolicyBriefing(url: string) {
  try { const page = new URL(url);
    return isPolicyNews(url) || (page.origin === "https://m.korea.kr" && page.pathname === "/briefing/pressReleaseView.do"
      && /^\?newsId=\d{9}$/.test(page.search) && !page.hash && !page.username && !page.password); }
  catch { return false; }
}
type Doc = {
  attachmentUrl: string | null;
  id: string; revision: number; enabled: boolean; url: string; title: string | null;
  organization: string | null; published: string | null;
  documentId: string | null; version: number | null; checkedAt: string | null; changedAt: string | null;
  reviewId: string | null; decision: string | null; scopes: string | null; basisUrl: string | null;
  standing: boolean; reactivating: boolean; held: boolean; retryPaused: boolean; searchable: boolean; operation: string | null; error: string | null;
};
const errors: Record<string,string> = {
  DOCUMENT_STATE_CHANGED:"다른 작업으로 상태가 바뀌었어요. 새 상태에서 다시 확인해 주세요.",
  CONSULTATION_SENSITIVE_INPUT:"민감정보 검사에서 보류됐습니다. 원문을 확인해 주세요.",
  SOURCE_DOCUMENT_VERSION_CHANGED:"미리보기 이후 판본이 바뀌었습니다. 새 원문을 다시 확인해 주세요.",
  SOURCE_TEXT_REVIEW_REQUIRED:"개인정보·제3자 권리와 본문 저장·추출 근거를 확인해 주세요.",
  DOCUMENT_SERVICE_RIGHTS_REQUIRED:"이 문서의 이용 조건과 제3자 권리를 확인해 주세요.",
  DOCUMENT_ALREADY_MANAGED:"이미 관리 중인 문서입니다. 목록에서 현재 판본과 이용 조건을 확인해 주세요.",
  SOURCE_USAGE_DECISION_INVALID:"확인한 이용 조건이나 허락서 번호를 입력해 주세요.",
  DOCUMENT_BOARD_URL_REQUIRED:"금융위원회 공식 게시물이나 정책브리핑의 금융위원회 정책뉴스·모바일 보도자료 URL을 입력해 주세요.",
  DOCUMENT_ATTACHMENT_REVIEW_REQUIRED:"첨부파일의 연결, 파일 변경 여부와 추출 구조를 확인하고 다시 검토해 주세요.",
  DOCUMENT_SYNDICATION_REVIEW_REQUIRED:"정책브리핑 원문의 제공기관, 본문 이용 조건과 그림 제외 범위를 다시 확인해 주세요.",
  DOCUMENT_SYNDICATED_DUPLICATE:"다른 공식 출처의 동일 자료가 이미 등록되어 있습니다. 이용할 판본을 확인해 주세요.",
  DOCUMENT_ATTACHMENT_ALREADY_REGISTERED:"같은 PDF 파일이 다른 게시물에 등록되어 있습니다.",
  DOCUMENT_BUSY:"이미 처리 중이에요.", DOCUMENT_PROCESS_INTERRUPTED:"이전 처리가 중단되어 재처리가 필요해요.",
  DOCUMENT_PUBLICATION_FAILED:"검색 반영에 실패했어요. 로컬 검색 서비스 상태를 확인한 뒤 다시 시도해 주세요.",
  DOCUMENT_STRUCTURE_UNSUPPORTED:"본문·표·각주 관계를 안전하게 추출할 수 없어요. 공식 원문의 구조를 검토해 주세요.",
  DOCUMENT_CHANGED_RIGHTS_REQUIRED:"원문 변경이 확인됐습니다. 새 판본의 이용 근거를 확인하고 다시 수집해 주세요.",
  DOCUMENT_COLLECTION_FAILED:"수집 또는 문서 처리에 실패했어요.",
  SOURCE_USAGE_TRANSITION_INVALID:"기존 허용 범위를 줄이거나 근거 URL을 바꾸려면 먼저 이용을 보류해 주세요.",
  SOURCE_USAGE_SCOPE_INVALID:"이용 범위와 확인 항목을 점검해 주세요.",
  SOURCE_USAGE_BASIS_INVALID:"이용 근거에 해당하는 HTTPS URL을 입력해 주세요.",
};
function message(error: unknown) {
  if (error instanceof ApiResponseError) {
    if (error.status===401 || error.status===403) return "로그인 상태와 문서 관리자 권한을 확인해 주세요.";
    return errors[error.code ?? ""] ?? ("요청을 처리하지 못했어요. "+(error.code ?? ""));
  }
  return "처리 결과를 확인할 수 없어요. 목록을 새로 확인해 주세요.";
}
const button="compact-button";
const input="block w-full rounded-control border border-border-strong bg-surface p-3";
const purposes={SEARCH:"로컬 검색",EXCERPT:"사용자 원문 발췌",EXTERNAL_AI:"외부 AI 전송"};
const date=(value:string|null)=>value ? new Date(value).toLocaleString("ko-KR",{timeZone:"Asia/Seoul"}) : "기록 없음";

function PolicyNewsReview({owner,url,basis,reason,onConfirm}:{owner:string;url:string;basis?:string;reason?:string;onConfirm:(digest:string, edition?:string)=>void}) {
  const [requested,setRequested]=useState(false);
  const preview=useQuery({queryKey:["policy-news-review",owner,url,basis,reason],enabled:requested,retry:false,gcTime:0,
    staleTime:Infinity,queryFn:({signal})=>apiFetch<{text:string;excludedFigures:number;reviewedBodySha256:string;reviewedEditionSha256:string;title:string;published:string;organization:string;basisUrl:string;reason:string}>(endpoint+"/policy-news/preview",
      {method:"POST",expectedAccountId:owner,signal,body:{url,basisUrl:basis,reason,inspectionConfirmed:true}})});
  return <div className="space-y-2">
    <button className={button} type="button" disabled={(basis !== undefined && (!basis.trim() || !reason?.trim())) || preview.isFetching}
      onClick={()=>{onConfirm("");if(requested)void preview.refetch();else setRequested(true);}}>원문의 이용 조건과 본문 확인</button>
    {preview.isFetching && <p role="status">본문을 확인하고 있어요.</p>}
    {preview.isError && <p role="alert">{message(preview.error)}</p>}
    {preview.isSuccess && !preview.isFetching && <><p>{preview.data.title} · {preview.data.organization} · {preview.data.published}</p>
      <p>이용 근거 · {preview.data.reason}</p>
      <p className="max-h-80 overflow-auto whitespace-pre-wrap" tabIndex={0}>{preview.data.text}</p>
      <a className="underline" href={preview.data.basisUrl} target="_blank" rel="noopener noreferrer">정책브리핑 원문과 비교하기</a>
      <p>제외할 그림과 캡션은 {preview.data.excludedFigures}개입니다. 그림에만 있는 조건이나 절차가 있으면 등록을 보류해 주세요.</p>
      <button type="button" className={button} onClick={()=>onConfirm(preview.data.reviewedBodySha256, preview.data.reviewedEditionSha256)}>미리보기에 원문의 적용 범위와 단서가 보존되었음을 확인했습니다</button></>}
  </div>;
}

type Attachment = {url:string;sha256:string};
function AttachmentReview({owner,page,basis,reason,onSelect}:{owner:string;page:string;basis:string;reason:string;onSelect:(file:Attachment|null)=>void}) {
  const [file,setFile]=useState("");
  const [consent,setConsent]=useState<{basis:string;reason:string}|null>(null);
  const inspection=consent?.basis===basis && consent?.reason===reason;
  const links=useQuery({queryKey:["managed-attachments",owner,page],retry:false,gcTime:0,
    queryFn:({signal})=>apiFetch<{name:string;url:string}[]>(endpoint+"/attachments",
      {method:"POST",expectedAccountId:owner,signal,body:{url:page}})});
  const preview=useQuery({queryKey:["managed-attachment-preview",owner,page,file],enabled:inspection,retry:false,gcTime:0,
    queryFn:({signal})=>apiFetch<{selection:Attachment;text:string}>(endpoint+"/attachments/preview",
      {method:"POST",expectedAccountId:owner,signal,body:{url:page,attachmentUrl:file,inspectionConfirmed:true,basisUrl:basis,reason}})});
  return <div className="space-y-2">
    {links.isPending && <p role="status">공식 게시물의 첨부 목록을 확인하고 있어요.</p>}
    {links.isError && <p role="alert">{message(links.error)}</p>}
    {links.data && (links.data.length ? <label className="block">검토할 PDF
      <select className={input} value={file} onChange={e=>{onSelect(null);setConsent(null);setFile(e.target.value);}}>
        <option value="">파일 선택</option>
        {links.data.map(link=><option key={link.url} value={link.url}>{link.name}</option>)}
      </select></label> : <p>이 게시물에 연결된 PDF가 없습니다.</p>)}
    {file && <a className="block text-primary underline" href={file} target="_blank" rel="noopener noreferrer">공식 PDF 열기 (새 창)</a>}
    {file && !inspection && <button className={button} type="button" disabled={!basis.trim() || !reason.trim()}
      onClick={()=>setConsent({basis,reason})}>이 파일의 저장·추출 이용 근거를 확인하고 추출문 보기</button>}
    {inspection && preview.isPending && <p role="status">PDF 본문을 추출하고 있어요.</p>}
    {preview.isError && <p role="alert">{message(preview.error)}</p>}
    {inspection && preview.data && <>
      <p>첨부파일의 이용 조건을 확인하고 아래 추출문을 원문의 조문·수치·각주·시행일과 대조해 주세요.</p>
      <pre tabIndex={0} aria-label="PDF 추출문" className="max-h-72 overflow-auto whitespace-pre-wrap rounded-control border p-3">{preview.data.text}</pre>
      <button type="button" className={button} onClick={()=>onSelect(preview.data.selection)}>이 파일로 진행</button></>}
  </div>;
}

export default function DocumentManagementPage() {
  const session=useSessionQuery();
  return <><AppHeader/><main className="list-page space-y-6">
    <h1 className="text-3xl font-bold">공식문서 관리</h1>
    {session.isPending ? <p role="status">로그인 상태 확인 중…</p> : session.data?.authenticated && session.data.accountId
      ? <Inventory key={session.data.accountId} owner={session.data.accountId}/>
      : <Link className="text-primary underline" href="/auth/login">관리자 계정으로 로그인</Link>}
  </main></>;
}

function Inventory({owner}:{owner:string}) {
  const [notice,setNotice]=useState("");
  const [page,setPage]=useState(0);
  const [inactive,setInactive]=useState(false);
  const [url,setUrl]=useState("");
  const [confirmed,setConfirmed]=useState(false);
  const [review,setReview]=useState<{body:string;edition:string}|null>(null);
  const list=useQuery({queryKey:["managed-documents",owner,page,inactive],retry:false,gcTime:0,
    queryFn:({signal})=>apiFetch<{items:Doc[];hasNext:boolean}>(endpoint+"?page="+page+"&inactive="+inactive,{cache:"no-store",signal}),
    placeholderData: previous => previous,
    refetchOnMount:"always",refetchOnWindowFocus:"always",
    refetchInterval:q=>q.state.data?.items.some(d=>d.operation)?3000:false});
  const canonicalUrl=registrationUrl(url);
  const supported=isPolicyBriefing(canonicalUrl);
  const ready=confirmed && supported && review !== null;
  const submitting=useRef(false);
  const create=useMutation({mutationFn:()=>apiFetch<string>(endpoint,{method:"POST",expectedAccountId:owner,
    body:{url:canonicalUrl,rightsConfirmed:confirmed,reviewedBodySha256:review?.body,reviewedEditionSha256:review?.edition}}),
    onSuccess:()=>{setUrl("");setConfirmed(false);setReview(null);setInactive(false);setPage(0);},
    onSettled:async()=>{try {await list.refetch();} finally {submitting.current=false;}},retry:false});
  if(list.isError) return <p role="alert">{message(list.error)} <button className={button} onClick={()=>void list.refetch()}>다시 확인</button></p>;
  if(!list.data) return <p role="status">문서 목록 확인 중…</p>;
  return <><Toast message={notice} onClose={()=>setNotice("")}/><form className="space-y-3 rounded-card bg-surface p-5" onSubmit={(e:FormEvent)=>{e.preventDefault();if(ready && !submitting.current){submitting.current=true;create.mutate();}}}>
    <fieldset disabled={create.isPending} className="space-y-3">
      <legend className="text-xl font-bold">공식문서 등록</legend>
      <label className="block text-base font-semibold">공식문서 URL<input className={input} required type="url" maxLength={2000} value={url}
        aria-describedby="official-url-help" onChange={e=>{setUrl(e.target.value);setConfirmed(false);setReview(null);}}/></label>
      <p id="official-url-help" className="secondary">정책브리핑의 금융위원회 정책뉴스 또는 모바일 보도자료 원문을 입력하세요. 제공기관과 본문 이용표시를 공식 페이지에서 확인합니다.</p>
      {url.trim() && !supported && <p role="status">이 주소에서는 이용 조건과 본문을 자동 확인할 수 없습니다.</p>}
      {supported && <PolicyNewsReview key={url} owner={owner} url={canonicalUrl} onConfirm={(body,edition)=>{
        setConfirmed(false);setReview(body && edition ? {body,edition} : null);
      }}/>}
      <label className="flex min-h-11 items-center gap-2 text-base font-semibold"><input type="checkbox" required disabled={!review} checked={confirmed}
        aria-describedby="rights-help" onChange={e=>setConfirmed(e.target.checked)}/>문서의 이용 조건 및 제3자 저작권을 확인했습니다.</label>
      <p id="rights-help" className="secondary">시행 시점과 조건·예외·각주를 원문과 대조하고 개인정보 및 제3자 자료가 없는지 확인해 주세요. 본문 저장·검색·발췌·외부 AI 전송에 이용합니다.</p>
      <button className={button+" ml-auto block"} disabled={!ready || create.isPending}>문서 등록하기</button>
    </fieldset>
    {create.isPending && <p role="status">원문을 수집하고 검색에 반영하고 있어요.</p>}
    {create.isError && <p role="alert">{message(create.error)}</p>}{create.isSuccess && <p role="status">등록 처리가 끝났습니다. 아래 목록에서 판본과 검색 반영 상태를 확인해 주세요.</p>}
  </form>
  <div className="flex flex-wrap items-center justify-between gap-2">
    <div role="group" aria-label="문서 상태" className="status-filter flex rounded-control border border-border p-1">
      {["활성 문서", "비활성·재활성 검토 중"].map((label, index) => <button key={label}
        type="button" aria-pressed={inactive === Boolean(index)}
        className="rounded-control px-2 text-sm aria-pressed:bg-foreground aria-pressed:text-white"
        onClick={() => { setInactive(Boolean(index)); setPage(0); }}>{label}</button>)}
    </div>
    <button className="compact-button ml-auto" disabled={list.isFetching} onClick={()=>void list.refetch()}>목록 새로 확인</button>
  </div>
  {list.isPlaceholderData ? <p role="status">문서 목록 확인 중…</p> : !list.data.items.length && <p>표시할 문서가 없어요.</p>}
  <div className="space-y-6" inert={list.isPlaceholderData} style={{visibility:list.isPlaceholderData ? "hidden" : undefined}}>
    {list.data.items.map(doc=><DocumentCard key={doc.id+":"+doc.revision} doc={doc} owner={owner} notify={setNotice} refresh={()=>list.refetch()}/>)}
  </div>
  <ListPagination page={page} hasNext={!list.isPlaceholderData && list.data.hasNext} onChange={setPage} showSinglePage/></>;
}

function DocumentCard({doc,owner,refresh,notify}:{doc:Doc;owner:string;notify:(message:string)=>void;refresh:()=>Promise<unknown>}) {
  const [panel, setPanel] = useState<"collect" | "rights" | "hold" | null>(null);
  const [future,setFuture]=useState(false);
  const [basis,setBasis]=useState(doc.basisUrl ?? "");
  const [reason,setReason]=useState("");
  const [privacy,setPrivacy]=useState(false),[third,setThird]=useState(false),[storage,setStorage]=useState(false);
  const [scopes,setScopes]=useState<string[]>([]);
  const [reviewPdf,setReviewPdf]=useState(false);
  const [newsDigest,setNewsDigest]=useState("");
  const [attachment,setAttachment]=useState<Attachment|null>(null);
  const [confirm,setConfirm]=useState<"allow"|"hold"|"publish"|"disable"|null>(null);
  const sending=useRef(false);
  const mutation=useMutation({retry:false,mutationFn:({action,fields}:{action:string;fields:object})=>
    apiFetch<void>(endpoint+"/"+doc.id+"/"+action,{method:"POST",expectedAccountId:owner,body:{revision:doc.revision,...fields}}),
    onSuccess:(_,request)=>notify(({
      collect:"원문 확인을 마쳤습니다.", rights:"판본의 이용 조건을 갱신했습니다.", publish:"공개 검색에 반영했습니다.",
      disable:"문서를 비활성화했습니다.", reactivate:"재활성 검토를 시작했습니다.",
    } as Record<string,string>)[request.action]),
    onSettled:async()=>{try {await refresh();} finally {sending.current=false;}}});
  const send=(action:string,fields:object={})=>{
    if(sending.current) return;
    sending.current=true;
    mutation.mutate({action,fields});
  };
  const reviewed=privacy && third && storage && basis.trim().startsWith("https://") && !!reason.trim();
  const officialUrl=safeOfficialLink(doc.url);
  const busy=mutation.isPending || !!doc.operation;
  const rights=(decision:"ALLOWED"|"HOLD")=>send("rights",{documentId:doc.documentId,reviewId:doc.reviewId,basisUrl:basis,reason,futureVersions:decision==="ALLOWED" && future,
    scopes:decision==="ALLOWED"?["STORE","EXTRACT","REVIEW",...scopes]:[],privacyReviewed:privacy,thirdPartyReviewed:third,decision});
  return <section className="space-y-3 rounded-card border border-border bg-surface p-5">
    <h2 className="text-lg font-bold">{doc.title ?? "등록 후보"}</h2>
    <p className="secondary">{doc.organization ?? "발행기관 미확인"} · {doc.published ?? "게시일 미확인"}</p>
    {officialUrl && <a className="break-all text-primary underline" href={officialUrl} target="_blank" rel="noopener noreferrer">공식 원문 열기 (새 창) <span aria-hidden="true">↗</span></a>}
    <p>{!doc.enabled?"비활성":doc.reactivating?"재활성 검토 중":doc.operation==="COLLECT"?"수집 중":doc.operation==="PUBLISH"?"검색 반영 중":doc.version?"판본 "+doc.version:"수집 전"} · {doc.searchable?"공개 검색 반영됨":doc.held || doc.decision==="HOLD" || doc.decision==="REJECTED"?"검색 보류":"공개 검색 미반영"}</p>
    <p className="secondary">마지막 정상 원문 확인 {date(doc.checkedAt)} · 마지막 본문 변경 {date(doc.changedAt)}</p>
    <p className="secondary">이용조건 {doc.decision==="ALLOWED"?"허용":doc.decision==="HOLD"?"보류":doc.decision==="REJECTED"?"불가":"미검토"}
      {doc.scopes && ": "+doc.scopes.split(",").map(s=>({...purposes,STORE:"저장",EXTRACT:"추출",REVIEW:"검토"}[s as keyof typeof purposes] ?? s)).join(", ")}</p>
    {doc.retryPaused && <p>자동 확인이 보류됐습니다. 실패 원인과 이용 근거를 확인한 뒤 수동으로 재처리해 주세요.</p>}
    {doc.error && <p role="alert">{errors[doc.error] ?? "문서 처리 실패"} ({doc.error})</p>}
    {!doc.enabled && <button className={button} disabled={busy} onClick={()=>send("reactivate")}>재활성 검토 시작</button>}
    {doc.reactivating && <p>원문을 다시 확인하고 이용 범위를 승인한 뒤 공개 검색에 반영하면 활성화됩니다.</p>}
    {doc.standing && <p>이 URL의 후속 판본에 적용할 이용 근거가 등록되어 있습니다.</p>}
    {doc.enabled && <div className="flex flex-wrap items-center gap-2">
      <button className={button} disabled={busy} aria-expanded={panel==="collect"} onClick={()=>setPanel(panel==="collect"?null:"collect")}>수동 갱신</button>
      {doc.documentId && (!doc.searchable || !doc.standing || doc.reactivating || !Object.keys(purposes).every(scope=>doc.scopes?.split(",").includes(scope))) &&
        <button className={button} disabled={busy} aria-expanded={panel==="rights"} onClick={()=>setPanel(panel==="rights"?null:"rights")}>이용 범위 검토</button>}
      {doc.documentId && <button className={button} disabled={mutation.isPending} aria-expanded={panel==="hold"} onClick={()=>setPanel(panel==="hold"?null:"hold")}>이용권 철회·보류</button>}
      {doc.documentId && !doc.searchable && doc.decision==="ALLOWED" && doc.scopes?.split(",").includes("SEARCH") &&
        <button className={button} disabled={busy} onClick={()=>setConfirm("publish")}>공개 검색에 반영</button>}
      <button className={button} disabled={mutation.isPending} onClick={()=>setConfirm("disable")}>문서 비활성화</button>
    </div>}
    {doc.enabled && panel && <div className="space-y-3"><label className="block">이용 근거 URL<input className={input} type="url" value={basis} onChange={e=>{setBasis(e.target.value);setAttachment(null);setNewsDigest("");}}/></label>
      <label className="block">확인 근거 또는 보류 사유<input className={input} maxLength={1000} value={reason} onChange={e=>{setReason(e.target.value);setAttachment(null);setNewsDigest("");}}/></label>
      {panel!=="hold" && <><label className="block"><input type="checkbox" checked={storage} onChange={e=>setStorage(e.target.checked)}/> 본문 저장·추출·검토 허용 확인</label>
      <label className="block"><input type="checkbox" checked={privacy} onChange={e=>setPrivacy(e.target.checked)}/> 개인정보 검토 완료</label>
      <label className="block"><input type="checkbox" checked={third} onChange={e=>setThird(e.target.checked)}/> 제3자 권리 검토 완료</label></>}
      {panel==="collect" && !isPolicyBriefing(doc.url) && (doc.attachmentUrl || !doc.documentId) && <><button type="button" className={button} onClick={()=>{setReviewPdf(!reviewPdf);setAttachment(null);setNewsDigest("");setStorage(false);setThird(false);setPrivacy(false);}}>
        {reviewPdf?"파일 선택 취소":"첨부 PDF 다시 검토"}</button>
        {reviewPdf && <AttachmentReview owner={owner} page={doc.url} basis={basis} reason={reason} onSelect={file=>{setAttachment(file);setStorage(false);setThird(false);setPrivacy(false);}}/>}
        {attachment && <p role="status">검토한 PDF를 선택했습니다.</p>}</>}
      {panel==="collect" && isPolicyNews(doc.url) && <PolicyNewsReview key={JSON.stringify([doc.url,basis,reason])} owner={owner} url={doc.url} basis={basis} reason={reason} onConfirm={setNewsDigest}/>}
      {panel==="collect" && <button className={button} disabled={busy || !reviewed || (isPolicyNews(doc.url) && !newsDigest) || (reviewPdf && !attachment)} onClick={()=>send("collect",{attachment,permission:{basisUrl:basis,reason,reviewedBodySha256:newsDigest || null,storageAndExtractionApproved:storage,privacyReviewed:privacy,thirdPartyReviewed:third}})}>
        {doc.version || doc.error?"원문 다시 수집":"원문 수집"}</button>}
      {panel==="rights" && doc.documentId && <><fieldset><legend>추가로 허용된 이용 범위</legend>{Object.entries(purposes).map(([key,label])=>
        <label className="mr-4 inline-block" key={key}><input type="checkbox" checked={scopes.includes(key)}
          onChange={e=>setScopes(e.target.checked?[...scopes,key]:scopes.filter(s=>s!==key))}/> {label}</label>)}</fieldset>
        {!doc.attachmentUrl && <label className="block"><input type="checkbox" checked={future} onChange={e=>setFuture(e.target.checked)}/>
          이용 근거가 이 URL의 후속 텍스트 판본에도 동일하게 적용됨을 확인했습니다</label>}
        <button className={button} disabled={busy || !reviewed} onClick={()=>setConfirm("allow")}>선택한 이용 범위 승인</button></>}
      {panel==="hold" && <button className={button} disabled={mutation.isPending || !basis.trim() || !reason.trim()} onClick={()=>setConfirm("hold")}>철회·보류 확인</button>}
    </div>}
    {confirm && <ConfirmDialog title={{allow:"선택한 이용 범위를 승인할까요?",hold:"이 판본의 이용을 보류할까요?",publish:"공개 검색에 반영할까요?",disable:"문서를 비활성화할까요?"}[confirm]}
      description={confirm==="disable" || confirm==="hold" ? "공개 검색과 새로운 상담 근거에서 제외합니다." : "이 판본에 대해 검토한 이용 조건과 검색 반영 범위를 확인해 주세요."}
      confirmLabel={{allow:"이용 승인",hold:"이용 보류",publish:"검색 반영",disable:"비활성화"}[confirm]} onCancel={()=>setConfirm(null)}
      onConfirm={()=>{setConfirm(null);if(confirm==="hold" || confirm==="allow")rights(confirm==="hold"?"HOLD":"ALLOWED");else send(confirm);}}/>}
    {mutation.isPending && <p role="status">문서 상태를 갱신하고 있어요.</p>}
    {mutation.isError && <p role="alert">{message(mutation.error)}</p>}
  </section>;
}
