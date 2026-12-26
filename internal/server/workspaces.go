package server

import (
	"cmp"
	"context"
	"errors"
	"net/http"

	"github.com/efoncubierta/nabu/api"
	"github.com/efoncubierta/nabu/internal/store"
)

type roomKey struct{}

// roomOf is the workspace that a request came through, and whether its address named it.
func roomOf(ctx context.Context) (id string, named bool) {
	id, named = ctx.Value(roomKey{}).(string)
	return cmp.Or(id, store.Default), named
}

// saved is what is kept in the workspace of a request. It is the only way to the store, except for what is about all of them.
func (s *Server) saved(ctx context.Context) (*store.Workspace, error) {
	if s.store == nil {
		return nil, &api.Error{Status: 404, Code: "no-workspaces", Message: "this server keeps nothing. Send everything in the request: the content, the kits of its style, and the documents it uses"}
	}
	id, _ := roomOf(ctx)
	return s.store.In(id), nil
}

// rooms answers /workspaces/{workspace}/… with what would answer without it, in that workspace. Nothing in the rest of a
// request can name another one.
func rooms(next http.Handler) http.Handler { return inRoom("/workspaces/", next) }

// inRoom does the same for addresses that begin in another way.
func inRoom(before string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		id := r.PathValue("workspace")
		if !projectName.MatchString(id) {
			fail(w, bad("bad-name", "a workspace's name has small letters, numbers and dashes, and 64 of them at most. A UUID is one"))
			return
		}
		http.StripPrefix(before+id, next).ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), roomKey{}, id)))
	})
}

// outside is for what is about all the workspaces, which nobody in one of them can ask.
func (s *Server) outside(r *http.Request) error {
	if _, named := roomOf(r.Context()); named {
		return noSuch(r)
	}
	_, err := s.saved(r.Context())
	return err
}

func (s *Server) workspaces(r *http.Request) (any, error) {
	if err := s.outside(r); err != nil {
		return nil, err
	}
	return s.store.Workspaces(r.Context())
}

func (s *Server) removeWorkspace(r *http.Request) (any, error) {
	if err := s.outside(r); err != nil {
		return nil, err
	}
	id := r.PathValue("workspace")
	return map[string]string{"removed": id}, errors.Join(s.store.Remove(r.Context(), id), s.exports.RemoveAll(r.Context(), id))
}
