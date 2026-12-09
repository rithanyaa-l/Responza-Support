import { Tx } from '@/components/Icon';
import { Modal } from '@/components/Modal';

export function HelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} id="hmodal" boxClass="hbox" labelledBy="hh">
      <div className="hhead">
        <h3 id="hh">
          <Tx>📘 Help &amp; User Guide</Tx>
        </h3>
      </div>
      <div className="hbody">
        <div className="hsteps">
          <div><b>1</b><span>Create a template</span></div>
          <div><b>2</b><span>Find it with filters</span></div>
          <div><b>3</b><span>Copy, share or edit</span></div>
        </div>
        <details open>
          <summary>What is this tool?</summary>
          <div>
            Responza keeps ready-made replies for your support team in one place. New joinees can quickly find the right answer by{' '}
            <b>module</b>, <b>keyword</b> or <b>title</b>, copy it and reply to the customer.
          </div>
        </details>
        <details>
          <summary>Videos and documents</summary>
          <div>
            Open <b>Videos</b> or <b>Documents</b> from the menu, the hero buttons or the Learning hub. Upload files, search them by name or
            module, and link related videos and documents together. Files are stored on your team&apos;s Responza server, so everyone on the team can open them.
          </div>
        </details>
        <details>
          <summary>Header menu, dark and light theme</summary>
          <div>
            The menu at the top stays in view while you scroll. Use <b>Find a reply</b>, <b>Add template</b> and <b>Saved templates</b> to jump to
            that part of the page, and <b>Help</b> to open this guide. On a phone, tap <Tx>☰</Tx> to open the menu.
            <p>
              The sun / moon button in the menu switches between the <b>dark</b> and <b>light</b> theme. Responza starts with your computer&apos;s
              setting and remembers your choice in this browser.
            </p>
          </div>
        </details>
        <details>
          <summary>Popups</summary>
          <div>
            Every popup (Edit, Share, Upload, My profile, Help and the others) has a <Tx>✕</Tx> close icon in its top-right corner. You can also
            press <kbd>Esc</kbd> or click outside the popup to close it.
          </div>
        </details>
        <details>
          <summary>Create a template</summary>
          <div>
            <ol>
              <li>Go to <b>Add new template</b> on the home page.</li>
              <li>
                Fill the fields marked with a red <span className="req">*</span>: <b>Module name</b>, <b>Severity</b>, <b>Template type</b>,{' '}
                <b>Keywords</b> and <b>Problem? No Problem!</b> (the reply sent to the customer). <b>Template type</b> is always required and is already set to <b>Text</b>.
              </li>
              <li>
                <b>Problem? Let&apos;s Debug!</b> (internal debugging steps for the tech team, never sent to the customer) is <b>optional</b>. Its box
                has a dashed border until you type in it. The title is optional too.
              </li>
              <li>
                <b>Module name</b>: pick an existing module from the list, or type a new name and choose <b>Add “…” as a new module</b> (or press{' '}
                <kbd>Enter</kbd>). The list also contains every module used in <b>Videos</b> and <b>Documents</b>, so a module added there can be
                chosen here straight away.
              </li>
              <li>Type a keyword and press <kbd>Enter</kbd> to add it as a tag. Click × on a tag to remove it.</li>
              <li>
                Write the customer reply in the green <b>No Problem</b> box and, if needed, the tech-team steps in the amber <b>Debug</b> box. You can
                type placeholders such as <code>{'{customer}'}</code>, <code>{'{module}'}</code>, <code>{'{ticket}'}</code> and{' '}
                <code>{'{agent}'}</code>; Find a reply fills them in for you.
              </li>
              <li>Click <b>Save template</b>. A green message confirms it is saved.</li>
            </ol>
            <p>
              <b>Severity</b> is Low, Medium, High or Critical and shows as a colour on the card. <b>Template type</b> is Text (chat or email
              replies); voice templates are no longer used.
            </p>
          </div>
        </details>
        <details>
          <summary>Find the right template</summary>
          <div>
            <ul>
              <li>Use the <b>Module name</b>, <b>Keyword</b> and <b>Template title</b> filters. They work together.</li>
              <li><b>Starred only</b> shows your favourites.</li>
              <li>The <b><Tx>✕ Clear</Tx></b> button appears only when a filter is applied. Click it to reset everything.</li>
              <li>Dropdowns open with a click or the arrow keys; use <kbd>↑</kbd> <kbd>↓</kbd> and <kbd>Enter</kbd> to choose, <kbd>Esc</kbd> to close.</li>
            </ul>
          </div>
        </details>
        <details>
          <summary>Work with a template card</summary>
          <div>
            <ul>
              <li><Tx>☆</Tx> <b>Star</b> marks a favourite, and starred templates move to the top. Stars are personal to you.</li>
              <li>
                <Tx>📋</Tx> <b>Copy icon</b> copies both parts with their headings, <b>Problem? No Problem!</b> and <b>🛠 Problem? Let&apos;s Debug!</b>.
                A part that is empty is copied as <b>NIL</b>.
              </li>
              <li><Tx>🗑</Tx> <b>Delete icon</b> asks for confirmation before deleting. You see it only if your access allows deleting that template.</li>
              <li><b>Read more</b> opens the full text of every card in that row at once, and <b>Show less</b> closes the row again.</li>
              <li><Tx>🔗</Tx> <b>Share</b> offers Copy text, Email, WhatsApp and other apps. It sends only the customer reply unless you tick <b>Include internal debug notes</b>.</li>
              <li><Tx>✏️</Tx> <b>Edit</b> opens a small popup. Change the fields and click <b>Save changes</b>.</li>
            </ul>
            <p>Long module names are shortened with …. Hover over one to see the full name.</p>
          </div>
        </details>
        <details>
          <summary>Match a customer message or screenshot</summary>
          <div>
            <ul>
              <li>Under an AI reply, tap <Tx>👍</Tx> or <Tx>👎</Tx> to tell us if it helped. Counts are kept per template so weak templates are easy to spot.</li>
              <li>If AI is switched on for your team, it works automatically: after you stop typing (or add a screenshot) the AI reads the message and screenshot, picks the best template and writes a reply for you to review.</li>
              <li>Paste what the customer wrote into the <b>Find a reply from the customer&apos;s message</b> box. A <b>Suggested reply</b> appears, filled in from the best matching template. Add the <b>Ticket number</b> to fill in <code>{'{ticket}'}</code>. Edit it if needed, then click the <b>copy</b> icon at the top right of the Suggested reply box to copy both parts (an empty part is copied as <b>NIL</b>), or the copy icon on one box to copy only that part.</li>
              <li>Got a screenshot? Click <b>Upload screenshot</b>, paste it with <kbd>Ctrl</kbd>+<kbd>V</kbd>, or drag it into the box. The page reads the text in the image, finds a matching template and adds a thank-you line for the screenshot. Typing a few words such as &quot;this is the issue&quot; or the module name makes the match better.</li>
              <li>Other matching templates are listed below. Click <b>Use this reply</b> to switch to one, or <b>Copy</b> to copy both of its parts.</li>
              <li>If nothing matches, a general reply is suggested so you always have something to send.</li>
            </ul>
          </div>
        </details>
        <details>
          <summary>Sort, coverage and bulk actions</summary>
          <div>
            <ul>
              <li><b>Sort by</b> offers Newest, A–Z, Severity or Most used. Starred templates always stay on top.</li>
              <li><b>Module coverage</b> lists each module with its Low, Medium, High and Critical counts and flags modules that have no High or Critical template. Click a row to filter by that module.</li>
              <li>Tick the box on cards (or <b>Select all</b>) to <b>Share</b>, <b>Export</b> (JSON or CSV) or <b>Delete</b> several templates at once.</li>
            </ul>
          </div>
        </details>
        <details>
          <summary>Owner and last updated</summary>
          <div>
            Each card shows when it was last updated and how many times it was copied. The person who created or last updated it is shown on the
            right side of the card, taken from their Responza account.
          </div>
        </details>
        <details>
          <summary>Import templates from a file</summary>
          <div>
            <p>If your admin has given you the Import permission, click the upload icon next to &quot;Saved templates&quot; and choose a <b>.json</b> or <b>.csv</b> file. Imported templates are added to the top of the list, and templates that already exist are skipped.</p>
            <p><b>JSON example</b></p>
            <pre>{'[{"title":"Login help","keywords":["login","password"],"module":"Accounts","severity":"High","type":"text","no_problem":"Hi {customer}, please reset your password.","debug":"Please share a screenshot of the error and your user ID."}]'}</pre>
            <p>
              <b>CSV</b>: the first row holds column names: <code>title, keywords, module, severity, type, no_problem, debug</code> (an older{' '}
              <code>body</code> column also works). Separate several keywords with ; or |. Only a description is needed to import:{' '}
              <code>no_problem</code> and/or <code>debug</code>, or <code>body</code>. Templates missing either part can be completed later with Edit.
              Every imported template becomes a Text template.
            </p>
          </div>
        </details>
        <details>
          <summary>Videos and documents: modules, download and delete</summary>
          <div>
            <ul>
              <li>
                <b>File name</b>: after you choose files, each one gets a name box, filled in from the file&apos;s own name. Change it to anything you
                like before clicking Upload. To change it later, click the <b>pencil</b> button on the file (you can rename files you uploaded; admins can
                rename any file). The new name is also used when the file is downloaded.
              </li>
              <li>Every upload needs a <b>Module</b>. A new module typed here also appears in the <b>Module name</b> list of Add new template and Edit.</li>
              <li>
                There are no upload restrictions: any file type, any size, as many files as you like, and the same file can be uploaded again.
                Videos in MP4 (H.264) and documents in PDF, Word, Excel, text or image formats can be previewed here; other files show a note instead.
              </li>
              <li><b>Download</b> and the <Tx>🗑</Tx> delete button show only if your access allows them. People with <b>Support</b> access can watch and view files but cannot download or delete them.</li>
              <li>The page footer always stays at the bottom of the window, even when there are only a few files.</li>
            </ul>
          </div>
        </details>
        <details>
          <summary>My profile, password and log out</summary>
          <div>
            <ul>
              <li>Click <b>My profile</b> in the top menu to see your details and how many templates you created and updated.</li>
              <li>Change your name, role or team and click <b>Save profile</b>. You don&apos;t need to touch the password boxes for that.</li>
              <li>
                To change your password, use the <b>Password</b> section: type your <b>Current password</b>, the <b>New password</b> and{' '}
                <b>Confirm new password</b>, then click <b>Save profile</b>. Click the <Tx>👁</Tx> eye icon in any password box to show or hide what you
                typed. The eye icon is on every password box in Responza, including the sign-in screen.
              </li>
              <li><b>Log out</b> asks for confirmation, then signs you out of this browser. Your templates stay saved on the server.</li>
            </ul>
          </div>
        </details>
        <details>
          <summary>Access levels (Admin, Agent, Support)</summary>
          <div>
            <ul>
              <li><b>Admin</b> can do everything, including <b>Manage access</b>.</li>
              <li><b>Agent</b> starts with the standard Agent permissions. An admin chooses exactly what each agent can do with <b>Permissions</b>.</li>
              <li>
                <b>Support</b> starts with the standard Support permissions, and an admin can change them with <b>Permissions</b>. Support can{' '}
                <b>never download or delete</b>: no template export, no file download, no deleting templates or files. Those boxes are locked in the
                Permissions popup.
              </li>
              <li>
                Admins add people in <b>Manage access</b> with their name, email, access level, a temporary password and team. Changing someone&apos;s
                access level signs them out and starts them on that level&apos;s standard permissions.
              </li>
            </ul>
          </div>
        </details>
        <details>
          <summary>Tips for new joinees</summary>
          <div>
            <ul>
              <li>Start with the <b>module</b> filter, then narrow down by keyword.</li>
              <li>Check the severity colour on the card: green is Low, amber is Medium, red is High and dark red is Critical.</li>
              <li>Always read the reply and replace any placeholders before sending it to the customer.</li>
              <li>Star the templates you use every day so they stay at the top.</li>
            </ul>
          </div>
        </details>
        <details>
          <summary>Frequently asked questions</summary>
          <div>
            <p><b>Where is my data stored?</b> On your team&apos;s Responza server (MongoDB). Everyone on the team sees the same templates, videos and documents.</p>
            <p><b>Why can&apos;t I save a template?</b> A required field (red *) is empty. The message at the top tells you which one.</p>
            <p><b>Can I change a template later?</b> Yes. Use Edit on the card, or the trash icon to delete it.</p>
            <p><b>How do I get an account?</b> Ask your Responza admin. Admins add people and choose what each person can do from <b>Manage access</b>.</p>
            <p><b>Why don&apos;t I see Download or Delete?</b> Your access level or permissions don&apos;t include them. Support users never have them; agents can ask an admin.</p>
          </div>
        </details>
      </div>
    </Modal>
  );
}
