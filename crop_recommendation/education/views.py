from datetime import date, timedelta

from django.db.models import Count, Exists, OuterRef, Prefetch, Q, Value
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Comment, Content
from .permissions import IsAuthenticatedOrReadOnly, IsAuthorOrAdmin
from .serializers import CommentSerializer, ContentSerializer


def visible_posts(user):
    """Published posts, plus the user's own posts awaiting review. Admins see everything."""
    qs = Content.objects.select_related('author')
    if user.is_authenticated and user.is_staff:
        return qs
    if user.is_authenticated:
        return qs.filter(Q(status=Content.APPROVED) | Q(author=user))
    return qs.filter(status=Content.APPROVED)


class ContentViewSet(viewsets.ModelViewSet):
    """
    Education posts (articles and YouTube videos).
    Logged-in users can post; every post is safety-checked first.
    Only the author or an admin can edit or delete a post.
    """
    serializer_class = ContentSerializer
    permission_classes = [IsAuthenticatedOrReadOnly, IsAuthorOrAdmin]
    parser_classes = [MultiPartParser, FormParser]

    PERIODS = {'week': 7, 'month': 30, 'year': 365}
    SORTS = {
        'newest': ['-created_at'],
        'oldest': ['created_at'],
        'comments': ['-num_comments', '-created_at'],
        'likes': ['-num_likes', '-created_at'],
        'title': ['title'],
    }

    def get_queryset(self):
        user = self.request.user
        # distinct: counting two relations at once would otherwise multiply the counts
        qs = visible_posts(user).annotate(
            num_comments=Count('comments', distinct=True),
            num_likes=Count('likes', distinct=True),
            is_liked=Exists(Content.likes.through.objects.filter(content_id=OuterRef('pk'), user_id=user.pk))
            if user.is_authenticated else Value(False),
        )
        if self.action == 'list':
            qs = self.filter_list(qs)
        sort = self.request.query_params.get('sort', 'newest')
        return qs.order_by(*self.SORTS.get(sort, self.SORTS['newest']))

    def filter_list(self, qs):
        """
        Optional filters:
          type=article|video          search=<words in title, article text, video description or author>
          period=week|month|year      date_from=YYYY-MM-DD  date_to=YYYY-MM-DD
          mine=1 (your own posts)     sort=newest|oldest|comments|likes|title
        """
        params = self.request.query_params

        kind = params.get('type')
        if kind in ('video', Content.YOUTUBE):
            qs = qs.filter(type=Content.YOUTUBE)
        elif kind == Content.ARTICLE:
            qs = qs.filter(type=Content.ARTICLE)

        for word in params.get('search', '').split():
            qs = qs.filter(
                Q(title__icontains=word)
                | Q(type=Content.ARTICLE, url_or_text__icontains=word)
                | Q(description__icontains=word)
                | Q(author__username__icontains=word)
                | Q(author__first_name__icontains=word)
                | Q(author__last_name__icontains=word)
            )

        days = self.PERIODS.get(params.get('period', ''))
        if days:
            qs = qs.filter(created_at__gte=timezone.now() - timedelta(days=days))
        for name, lookup in (('date_from', 'created_at__date__gte'), ('date_to', 'created_at__date__lte')):
            try:
                qs = qs.filter(**{lookup: date.fromisoformat(params[name])})
            except (KeyError, ValueError):
                pass  # missing or not a valid date: ignore

        if params.get('mine') in ('1', 'true') and self.request.user.is_authenticated:
            qs = qs.filter(author=self.request.user)
        return qs

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def like(self, request, pk=None):
        """Like the post, or remove the like if it is already liked (like Instagram's heart)."""
        post = self.get_object()
        if post.status != Content.APPROVED:
            return Response({'detail': "You can like this post once it is published."},
                            status=status.HTTP_400_BAD_REQUEST)
        if post.likes.filter(pk=request.user.pk).exists():
            post.likes.remove(request.user)
            liked = False
        else:
            post.likes.add(request.user)
            liked = True
        return Response({'liked': liked, 'likes_count': post.likes.count()})


class CommentViewSet(viewsets.ModelViewSet):
    """
    Comments on education posts.

    GET ?content=<id> returns that post's top-level comments, each with its replies.
    Anyone can read; logged-in users can comment and like; only authors can delete.
    """
    serializer_class = CommentSerializer
    permission_classes = [IsAuthenticatedOrReadOnly, IsAuthorOrAdmin]

    def get_queryset(self):
        reply_qs = Comment.objects.select_related('author').prefetch_related('likes', 'mentions')
        qs = Comment.objects.select_related('author').prefetch_related(
            'likes', 'mentions', Prefetch('replies', queryset=reply_qs)
        )
        qs = qs.filter(content__in=visible_posts(self.request.user))
        if self.action == 'list':
            qs = qs.filter(parent__isnull=True)
            content = self.request.query_params.get('content')
            if content:
                qs = qs.filter(content_id=content)
        return qs

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def like(self, request, pk=None):
        """Like the comment, or remove the like if it is already liked."""
        comment = self.get_object()
        if comment.likes.filter(pk=request.user.pk).exists():
            comment.likes.remove(request.user)
            liked = False
        else:
            comment.likes.add(request.user)
            liked = True
        return Response({'liked': liked, 'likes_count': comment.likes.count()})
