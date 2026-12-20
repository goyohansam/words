// 낱말 탐험대 — 선생님용 화면이 Firebase와 주고받는 부분 (기록은 읽기만 합니다)
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore, doc, collection, writeBatch, serverTimestamp,
  getDocFromServer, getDocsFromServer, setDoc, deleteDoc,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export async function create(config) {
  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  await new Promise((res) => { const un = onAuthStateChanged(auth, (u) => { un(); res(u); }); });
  if (!auth.currentUser) await signInAnonymously(auth);
  const uid = auth.currentUser.uid;
  const denied = (e) => e && e.code === 'permission-denied';

  return {
    // 이 기기가 선생님으로 들어와 있는가
    async isTeacher() {
      try { return (await getDocFromServer(doc(db, 'teachers', uid))).exists(); } catch (e) { if (denied(e)) return false; throw e; }
    },
    // 선생님 번호가 이미 정해져 있는가 ('yes' | 'no' | 'norules' = 새 보안 규칙을 아직 게시하지 않음)
    async ready() {
      try { return (await getDocFromServer(doc(db, 'admin', 'ready'))).exists() ? 'yes' : 'no'; }
      catch (e) { if (denied(e)) return 'norules'; throw e; }
    },
    // 맨 처음 한 번: 선생님 번호 정하기
    async setSecret(hash) {
      const b = writeBatch(db);
      b.set(doc(db, 'admin', 'secret'), { hash: hash });
      b.set(doc(db, 'admin', 'ready'), { at: serverTimestamp() });
      await b.commit();
    },
    // 선생님 번호로 들어가기 (맞으면 true)
    async enter(hash) {
      try { await setDoc(doc(db, 'teachers', uid), { codeHash: hash, at: serverTimestamp() }); return true; }
      catch (e) { if (denied(e)) return false; throw e; }
    },
    async leave() { await deleteDoc(doc(db, 'teachers', uid)); },
    // 모든 학생의 산책 기록
    async listExplorers() {
      const ss = await getDocsFromServer(collection(db, 'explorers'));
      return ss.docs.map((d) => {
        const x = d.data();
        return Object.assign({ id: d.id, seenAt: x.updatedAt && x.updatedAt.toMillis ? x.updatedAt.toMillis() : (x.at || 0) }, x);
      });
    },
  };
}
