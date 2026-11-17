// Pantallas de inicio de sesión y registro.
import * as API from '../api/endpoints';
import { setCurrentUser, setToken } from '../auth';
import { errorBox } from '../components/feedback';
import { h } from '../dom';
import { navigate, type Params } from '../router';

async function startSession(username: string, password: string, next?: string): Promise<void> {
  const { access_token } = await API.login(username, password);
  setToken(access_token);
  setCurrentUser(await API.getMe());
  navigate(next && next.startsWith('/') ? next : '/');
}

function field(label: string, input: HTMLInputElement): HTMLElement {
  return h('label', { class: 'field' }, h('span', null, label), input);
}

function authLayout(title: string, subtitle: string, form: HTMLFormElement, footer: HTMLElement): HTMLElement {
  return h(
    'section',
    { class: 'auth' },
    h('div', { class: 'auth__card' },
      h('div', { class: 'brand brand--big' }, 'Game', h('span', null, 'Boxd')),
      h('h1', null, title),
      h('p', { class: 'muted' }, subtitle),
      form,
      footer,
    ),
  );
}

export function loginView(page: HTMLElement, params: Params): void {
  const username = h('input', { class: 'input', name: 'username', autocomplete: 'username', required: true });
  const password = h('input', { class: 'input', type: 'password', name: 'password', autocomplete: 'current-password', required: true });
  const message = h('div');
  const submit = h('button', { class: 'btn btn--primary btn--block', type: 'submit' }, 'Entrar');

  const form = h(
    'form',
    {
      class: 'form',
      onsubmit: async (event: Event) => {
        event.preventDefault();
        submit.disabled = true;
        message.replaceChildren();
        try {
          await startSession(username.value.trim(), password.value, params.next);
        } catch (err) {
          message.replaceChildren(errorBox(err));
          submit.disabled = false;
        }
      },
    },
    field('Usuario o email', username),
    field('Contraseña', password),
    message,
    submit,
  );

  page.append(
    authLayout('Inicia sesión', 'Tu biblioteca de videojuegos te está esperando.', form,
      h('p', { class: 'auth__footer' }, '¿No tienes cuenta? ', h('a', { href: '#/register' }, 'Regístrate'))),
  );
  username.focus();
}

export function registerView(page: HTMLElement): void {
  const username = h('input', { class: 'input', name: 'username', autocomplete: 'username', required: true, minlength: '3', maxlength: '50' });
  const email = h('input', { class: 'input', type: 'email', name: 'email', autocomplete: 'email', required: true });
  const password = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', required: true, minlength: '8' });
  const repeat = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', required: true, minlength: '8' });
  const message = h('div');
  const submit = h('button', { class: 'btn btn--primary btn--block', type: 'submit' }, 'Crear cuenta');

  const form = h(
    'form',
    {
      class: 'form',
      onsubmit: async (event: Event) => {
        event.preventDefault();
        message.replaceChildren();
        if (password.value !== repeat.value) {
          message.replaceChildren(h('div', { class: 'alert alert--error' }, 'Las contraseñas no coinciden'));
          return;
        }
        submit.disabled = true;
        try {
          await API.register(username.value.trim(), email.value.trim(), password.value);
          await startSession(username.value.trim(), password.value);
        } catch (err) {
          message.replaceChildren(errorBox(err));
          submit.disabled = false;
        }
      },
    },
    field('Nombre de usuario', username),
    field('Email', email),
    field('Contraseña (mínimo 8 caracteres)', password),
    field('Repite la contraseña', repeat),
    message,
    submit,
  );

  page.append(
    authLayout('Crea tu cuenta', 'Guarda, valora y lleva la cuenta de todo lo que juegas.', form,
      h('p', { class: 'auth__footer' }, '¿Ya tienes cuenta? ', h('a', { href: '#/login' }, 'Inicia sesión'))),
  );
  username.focus();
}
